const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');

class ImageConversionService {
  /**
   * Convert image to another image format or PDF
   */
  async convert(inputPath, outputPath, targetFormat, options = {}) {
    const ext = targetFormat.toLowerCase();
    const quality = options.quality ? Math.min(100, Math.max(10, parseInt(options.quality))) : 85;
    const width = options.width ? parseInt(options.width) : null;
    const height = options.height ? parseInt(options.height) : null;

    if (ext === 'pdf') {
      return this.imageToPdf(inputPath, outputPath);
    }

    let pipeline = sharp(inputPath);

    if (width || height) {
      pipeline = pipeline.resize(width, height, {
        fit: options.fit || 'inside',
        withoutEnlargement: true
      });
    }

    switch (ext) {
      case 'jpg':
      case 'jpeg':
        pipeline = pipeline.jpeg({ quality, mozjpeg: true });
        break;
      case 'png':
        pipeline = pipeline.png({ compressionLevel: 8 });
        break;
      case 'webp':
        pipeline = pipeline.webp({ quality });
        break;
      case 'avif':
        pipeline = pipeline.avif({ quality });
        break;
      case 'tiff':
        pipeline = pipeline.tiff({ quality });
        break;
      default:
        pipeline = pipeline.toFormat(ext);
        break;
    }

    await pipeline.toFile(outputPath);
    return outputPath;
  }

  async imageToPdf(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
      sharp(inputPath).metadata().then(meta => {
        const doc = new PDFDocument({
          autoFirstPage: false
        });

        const writeStream = fs.createWriteStream(outputPath);
        doc.pipe(writeStream);

        doc.addPage({
          size: [meta.width, meta.height]
        });

        doc.image(inputPath, 0, 0, {
          width: meta.width,
          height: meta.height
        });

        doc.end();

        writeStream.on('finish', () => resolve(outputPath));
        writeStream.on('error', reject);
      }).catch(reject);
    });
  }

  /**
   * Multiple images into single PDF
   */
  async imagesToPdf(inputPaths, outputPath) {
    return new Promise(async (resolve, reject) => {
      try {
        const doc = new PDFDocument({ autoFirstPage: false });
        const writeStream = fs.createWriteStream(outputPath);
        doc.pipe(writeStream);

        for (const imgPath of inputPaths) {
          const meta = await sharp(imgPath).metadata();
          doc.addPage({ size: [meta.width, meta.height] });
          doc.image(imgPath, 0, 0, { width: meta.width, height: meta.height });
        }

        doc.end();
        writeStream.on('finish', () => resolve(outputPath));
        writeStream.on('error', reject);
      } catch (err) {
        reject(err);
      }
    });
  }
}

module.exports = new ImageConversionService();
