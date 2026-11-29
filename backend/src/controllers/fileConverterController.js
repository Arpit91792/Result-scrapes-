const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const FileConversion = require('../models/FileConversion');
const conversionService = require('../services/fileConverter/fileConversionService');
const pdfService = require('../services/fileConverter/pdfToolsService');
const { getSupportedMatrix, getFormatCategory } = require('../services/fileConverter/formatMatrix');
const { capabilities } = require('../services/fileConverter/systemDetector');
const logger = require('../utils/logger');

class FileConverterController {
  /**
   * Get supported formats matrix and system capabilities
   */
  async getSupportedFormats(req, res) {
    try {
      const matrix = getSupportedMatrix();
      res.json({
        matrix,
        capabilities: {
          libreoffice: capabilities.libreoffice,
          ffmpeg: capabilities.ffmpeg,
          tesseract: capabilities.tesseract,
          sharp: capabilities.sharp,
          nodePdfs: capabilities.nodePdfs,
          nodeDocs: capabilities.nodeDocs,
          nodeSheets: capabilities.nodeSheets
        }
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Single file conversion
   */
  async convertFile(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }

      const { targetFormat, options } = req.body;
      if (!targetFormat) {
        if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Target format is required.' });
      }

      const originalName = req.file.originalname;
      const srcExt = path.extname(originalName).replace(/^\./, '').toLowerCase();
      const tgtExt = targetFormat.replace(/^\./, '').toLowerCase();

      // Check format support
      const matrix = getSupportedMatrix();
      if (!matrix[srcExt] || !matrix[srcExt].includes(tgtExt)) {
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({
          error: `Conversion from .${srcExt} to .${tgtExt} is not supported.`
        });
      }

      let parsedOptions = {};
      if (options) {
        try { parsedOptions = typeof options === 'string' ? JSON.parse(options) : options; } catch (_) {}
      }

      const job = await FileConversion.create({
        userId: req.user._id,
        originalFileName: originalName,
        storedInputPath: req.file.path,
        sourceFormat: srcExt,
        targetFormat: tgtExt,
        originalSize: req.file.size,
        category: getFormatCategory(srcExt),
        options: parsedOptions,
        status: 'pending'
      });

      // Execute conversion
      conversionService.processJob(job._id).catch(err => {
        logger.error(`Background conversion error for ${job._id}: ${err.message}`);
      });

      res.status(201).json({
        success: true,
        jobId: job._id,
        status: job.status,
        message: 'Conversion started'
      });
    } catch (err) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Batch file conversion
   */
  async batchConvert(req, res) {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded.' });
      }

      const { targetFormat, options } = req.body;
      const batchId = uuidv4();
      const tgtExt = (targetFormat || '').replace(/^\./, '').toLowerCase();
      const matrix = getSupportedMatrix();

      let parsedOptions = {};
      if (options) {
        try { parsedOptions = typeof options === 'string' ? JSON.parse(options) : options; } catch (_) {}
      }

      const jobs = [];
      for (const file of req.files) {
        const srcExt = path.extname(file.originalname).replace(/^\./, '').toLowerCase();
        if (!matrix[srcExt] || !matrix[srcExt].includes(tgtExt)) {
          // Skip incompatible file or mark failed
          const failedJob = await FileConversion.create({
            userId: req.user._id,
            originalFileName: file.originalname,
            storedInputPath: file.path,
            sourceFormat: srcExt,
            targetFormat: tgtExt,
            originalSize: file.size,
            batchId,
            status: 'failed',
            errorMessage: `Cannot convert .${srcExt} to .${tgtExt}`
          });
          jobs.push(failedJob);
          continue;
        }

        const job = await FileConversion.create({
          userId: req.user._id,
          originalFileName: file.originalname,
          storedInputPath: file.path,
          sourceFormat: srcExt,
          targetFormat: tgtExt,
          originalSize: file.size,
          category: getFormatCategory(srcExt),
          options: parsedOptions,
          batchId,
          status: 'pending'
        });
        jobs.push(job);

        // Process in background
        conversionService.processJob(job._id).catch(err => {
          logger.error(`Batch job error ${job._id}: ${err.message}`);
        });
      }

      res.status(201).json({
        success: true,
        batchId,
        totalFiles: jobs.length,
        jobs: jobs.map(j => ({ id: j._id, name: j.originalFileName, status: j.status }))
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Get job status
   */
  async getStatus(req, res) {
    try {
      const job = await FileConversion.findOne({ _id: req.params.jobId, userId: req.user._id });
      if (!job) return res.status(404).json({ error: 'Job not found' });

      res.json({
        jobId: job._id,
        status: job.status,
        progress: job.progress,
        originalFileName: job.originalFileName,
        outputFileName: job.outputFileName,
        sourceFormat: job.sourceFormat,
        targetFormat: job.targetFormat,
        originalSize: job.originalSize,
        convertedSize: job.convertedSize,
        errorMessage: job.errorMessage,
        completedAt: job.completedAt
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Download converted file
   */
  async downloadFile(req, res) {
    try {
      const job = await FileConversion.findOne({ _id: req.params.jobId, userId: req.user._id });
      if (!job) return res.status(404).json({ error: 'Job not found' });

      if (job.status !== 'completed' || !job.storedOutputPath || !fs.existsSync(job.storedOutputPath)) {
        return res.status(400).json({ error: 'Converted file is not ready or has expired.' });
      }

      res.download(job.storedOutputPath, job.outputFileName || path.basename(job.storedOutputPath));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Download all successful batch files as ZIP
   */
  async downloadBatchZip(req, res) {
    try {
      const jobs = await FileConversion.find({ batchId: req.params.batchId, userId: req.user._id, status: 'completed' });
      if (!jobs || jobs.length === 0) {
        return res.status(404).json({ error: 'No completed files found for this batch.' });
      }

      const files = jobs
        .filter(j => j.storedOutputPath && fs.existsSync(j.storedOutputPath))
        .map(j => ({ path: j.storedOutputPath, name: j.outputFileName }));

      const zipName = `batch_converted_${Date.now()}.zip`;
      const zipPath = path.join(path.dirname(files[0].path), zipName);

      await conversionService.createZipArchive(files, zipPath);
      res.download(zipPath, zipName, () => {
        if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Get user conversion history & dashboard stats
   */
  async getHistory(req, res) {
    try {
      const history = await FileConversion.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(50);

      const totalConversions = await FileConversion.countDocuments({ userId: req.user._id });
      const successfulConversions = await FileConversion.countDocuments({ userId: req.user._id, status: 'completed' });
      const failedConversions = await FileConversion.countDocuments({ userId: req.user._id, status: 'failed' });

      res.json({
        stats: {
          total: totalConversions,
          successful: successfulConversions,
          failed: failedConversions
        },
        history
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Delete conversion history record
   */
  async deleteHistory(req, res) {
    try {
      const job = await FileConversion.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
      if (!job) return res.status(404).json({ error: 'Record not found' });

      if (job.storedInputPath && fs.existsSync(job.storedInputPath)) {
        try { fs.unlinkSync(job.storedInputPath); } catch (_) {}
      }
      if (job.storedOutputPath && fs.existsSync(job.storedOutputPath)) {
        try { fs.unlinkSync(job.storedOutputPath); } catch (_) {}
      }

      res.json({ success: true, message: 'Record deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Merge PDFs
   */
  async mergePdfs(req, res) {
    try {
      if (!req.files || req.files.length < 2) {
        return res.status(400).json({ error: 'Please upload at least 2 PDF files to merge.' });
      }

      const paths = req.files.map(f => f.path);
      const outName = `merged_${Date.now()}.pdf`;
      const outPath = path.join(path.dirname(paths[0]), outName);

      await pdfService.mergePdfs(paths, outPath);

      const stat = fs.statSync(outPath);
      const job = await FileConversion.create({
        userId: req.user._id,
        originalFileName: 'Multiple PDFs',
        storedOutputPath: outPath,
        outputFileName: outName,
        sourceFormat: 'pdf',
        targetFormat: 'pdf',
        category: 'pdf',
        convertedSize: stat.size,
        status: 'completed',
        progress: 100
      });

      res.json({ success: true, jobId: job._id, message: 'PDFs merged successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Split PDF
   */
  async splitPdf(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No PDF file uploaded.' });
      }

      const { pageRanges } = req.body;
      const outDir = path.dirname(req.file.path);
      const results = await pdfService.splitPdf(req.file.path, outDir, pageRanges);

      if (results.length === 1) {
        const stat = fs.statSync(results[0]);
        const job = await FileConversion.create({
          userId: req.user._id,
          originalFileName: req.file.originalname,
          storedOutputPath: results[0],
          outputFileName: path.basename(results[0]),
          sourceFormat: 'pdf',
          targetFormat: 'pdf',
          category: 'pdf',
          convertedSize: stat.size,
          status: 'completed',
          progress: 100
        });
        return res.json({ success: true, jobId: job._id });
      }

      // If multiple pages split, zip them
      const zipName = `split_${Date.now()}.zip`;
      const zipPath = path.join(outDir, zipName);
      await conversionService.createZipArchive(results.map(r => ({ path: r, name: path.basename(r) })), zipPath);

      const zipStat = fs.statSync(zipPath);
      const job = await FileConversion.create({
        userId: req.user._id,
        originalFileName: req.file.originalname,
        storedOutputPath: zipPath,
        outputFileName: zipName,
        sourceFormat: 'pdf',
        targetFormat: 'zip',
        category: 'pdf',
        convertedSize: zipStat.size,
        status: 'completed',
        progress: 100
      });

      res.json({ success: true, jobId: job._id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Compress PDF
   */
  async compressPdf(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No PDF file uploaded.' });
      }

      const outName = `compressed_${Date.now()}.pdf`;
      const outPath = path.join(path.dirname(req.file.path), outName);

      await pdfService.compressPdf(req.file.path, outPath);

      const stat = fs.statSync(outPath);
      const job = await FileConversion.create({
        userId: req.user._id,
        originalFileName: req.file.originalname,
        storedOutputPath: outPath,
        outputFileName: outName,
        sourceFormat: 'pdf',
        targetFormat: 'pdf',
        category: 'pdf',
        originalSize: req.file.size,
        convertedSize: stat.size,
        status: 'completed',
        progress: 100
      });

      res.json({ success: true, jobId: job._id, message: 'PDF compressed successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
}

module.exports = new FileConverterController();
