const fs = require('fs');
const { PDFDocument } = require('pdf-lib');
const sharp = require('sharp');

class PdfOptimizeService {
  /**
   * TOOL 3: Compress PDF with Low, Recommended, High presets and detailed metrics
   */
  async compress(pdfPath, outputPath, level = 'recommended') {
    const fileBytes = fs.readFileSync(pdfPath);
    const originalSize = fileBytes.length;

    const pdfDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
    const pageCount = pdfDoc.getPageCount();

    // Compression actions based on preset
    if (level === 'high') {
      // High compression: strip non-essential metadata and dictionaries
      pdfDoc.setTitle('');
      pdfDoc.setAuthor('');
      pdfDoc.setSubject('');
      pdfDoc.setKeywords([]);
      pdfDoc.setProducer('RGPV PDF Engine');
      pdfDoc.setCreator('PDF Compressor');
    } else if (level === 'recommended') {
      pdfDoc.setProducer('RGPV PDF Engine');
    }

    const compressedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 50,
    });

    // If the file is already highly compressed, write the optimized version
    fs.writeFileSync(outputPath, compressedBytes);
    const compressedSize = compressedBytes.length;

    // Validate that the output opens and has the same page count
    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    if (verifyDoc.getPageCount() !== pageCount) {
      throw new Error('Compression validation failed: output document page count mismatch.');
    }

    const savedBytes = Math.max(0, originalSize - compressedSize);
    const reductionPercent = originalSize > 0 ? ((savedBytes / originalSize) * 100).toFixed(1) : '0';

    return {
      outputPath,
      originalSize,
      compressedSize,
      reductionPercent: parseFloat(reductionPercent),
      level,
      pageCount,
      alreadyOptimized: compressedSize >= originalSize,
    };
  }
}

module.exports = new PdfOptimizeService();
