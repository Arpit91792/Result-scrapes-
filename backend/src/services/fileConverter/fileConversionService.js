const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const archiver = require('archiver');

const FileConversion = require('../../models/FileConversion');
const imageService = require('./imageConversionService');
const documentService = require('./documentConversionService');
const spreadsheetService = require('./spreadsheetConversionService');
const pdfService = require('./pdfToolsService');
const ocrService = require('./ocrConversionService');
const mediaService = require('./mediaConversionService');
const { getFormatCategory } = require('./formatMatrix');
const logger = require('../../utils/logger');

const STORAGE_ROOT = path.join(__dirname, '../../../storage/conversions');
if (!fs.existsSync(STORAGE_ROOT)) {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
}

class FileConversionService {
  /**
   * Process a single conversion job
   */
  async processJob(jobId) {
    const job = await FileConversion.findById(jobId);
    if (!job) throw new Error('Job not found');

    job.status = 'processing';
    job.progress = 10;
    await job.save();

    const inputPath = job.storedInputPath;
    const srcExt = job.sourceFormat.toLowerCase();
    const tgtExt = job.targetFormat.toLowerCase();

    const outFileName = `${path.basename(job.originalFileName, path.extname(job.originalFileName))}.${tgtExt}`;
    const outputPath = path.join(STORAGE_ROOT, `${job._id}_${outFileName}`);

    try {
      const category = getFormatCategory(srcExt);
      job.category = category;

      // ── OCR Path ──
      if (tgtExt === 'txt' && ['jpg', 'jpeg', 'png', 'webp', 'bmp'].includes(srcExt)) {
        job.progress = 30;
        await job.save();
        await ocrService.imageToTextFile(inputPath, outputPath);
      }
      // ── Image conversions ──
      else if (['jpg', 'jpeg', 'png', 'webp', 'avif', 'tiff', 'bmp', 'gif'].includes(srcExt)) {
        job.progress = 40;
        await job.save();
        await imageService.convert(inputPath, outputPath, tgtExt, job.options || {});
      }
      // ── PDF Source ──
      else if (srcExt === 'pdf') {
        job.progress = 30;
        await job.save();
        if (tgtExt === 'docx') {
          await pdfService.pdfToDocx(inputPath, outputPath);
        } else if (tgtExt === 'txt') {
          await pdfService.extractText(inputPath, outputPath);
        } else if (tgtExt === 'jpg' || tgtExt === 'png') {
          const imgs = await pdfService.pdfToImages(inputPath, STORAGE_ROOT, tgtExt);
          if (imgs.length > 0) {
            fs.copyFileSync(imgs[0], outputPath);
          }
        } else {
          throw new Error(`Unsupported PDF conversion to ${tgtExt}`);
        }
      }
      // ── Spreadsheet conversions ──
      else if (['xlsx', 'xls', 'csv', 'tsv', 'ods'].includes(srcExt)) {
        job.progress = 40;
        await job.save();
        await spreadsheetService.convert(inputPath, outputPath, srcExt, tgtExt, job.options || {});
      }
      // ── Document conversions ──
      else if (['docx', 'doc', 'txt', 'rtf', 'odt', 'html'].includes(srcExt)) {
        job.progress = 40;
        await job.save();
        await documentService.convert(inputPath, outputPath, srcExt, tgtExt, job.options || {});
      }
      // ── Audio / Video Media ──
      else if (['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'wma', 'opus', 'mp4', 'mov', 'mkv', 'avi', 'webm', 'mpeg', '3gp'].includes(srcExt)) {
        job.progress = 30;
        await job.save();
        await mediaService.convert(inputPath, outputPath, job.options || {});
      } else {
        throw new Error(`Unsupported source format: ${srcExt}`);
      }

      const outStat = fs.statSync(outputPath);
      job.storedOutputPath = outputPath;
      job.outputFileName = outFileName;
      job.convertedSize = outStat.size;
      job.status = 'completed';
      job.progress = 100;
      job.completedAt = new Date();
      await job.save();

      return job;
    } catch (err) {
      logger.error(`Conversion job ${jobId} failed: ${err.message}`);
      job.status = 'failed';
      job.progress = 0;
      job.errorMessage = err.message;
      await job.save();
      throw err;
    }
  }

  /**
   * Zip multiple files for batch download
   */
  async createZipArchive(files, zipPath) {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => resolve(zipPath));
      archive.on('error', reject);
      archive.pipe(output);

      for (const f of files) {
        if (fs.existsSync(f.path)) {
          archive.file(f.path, { name: f.name });
        }
      }

      archive.finalize();
    });
  }

  /**
   * Clean files older than 24h
   */
  async cleanExpiredFiles(maxAgeMs = 24 * 60 * 60 * 1000) {
    try {
      const now = Date.now();
      const files = fs.readdirSync(STORAGE_ROOT);
      for (const f of files) {
        const full = path.join(STORAGE_ROOT, f);
        const stat = fs.statSync(full);
        if (now - stat.mtimeMs > maxAgeMs) {
          fs.unlinkSync(full);
        }
      }
    } catch (err) {
      logger.warn('Error cleaning expired files:', err.message);
    }
  }
}

module.exports = new FileConversionService();
