const path = require('path');
const fs = require('fs');
const { createWorker } = require('tesseract.js');
const PDFDocument = require('pdfkit');

class OcrConversionService {
  async extractText(imagePath, language = 'eng') {
    const worker = await createWorker(language, 1, {
      logger: () => {}
    });

    try {
      const ret = await worker.recognize(imagePath);
      return ret.data.text || '';
    } finally {
      await worker.terminate().catch(() => {});
    }
  }

  async imageToTextFile(imagePath, outputPath, language = 'eng') {
    const text = await this.extractText(imagePath, language);
    fs.writeFileSync(outputPath, text, 'utf8');
    return outputPath;
  }

  async imageToSearchablePdf(imagePath, outputPath, language = 'eng') {
    const text = await this.extractText(imagePath, language);
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40 });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      doc.fontSize(14).font('Helvetica-Bold').text('OCR Searchable Document', { align: 'center' });
      doc.moveDown();
      doc.fontSize(11).font('Helvetica').text(text);

      doc.end();
      stream.on('finish', () => resolve(outputPath));
      stream.on('error', reject);
    });
  }
}

module.exports = new OcrConversionService();
