const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb, degrees } = require('pdf-lib');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.mjs');
const { Document, Packer, Paragraph, TextRun } = require('docx');
const sharp = require('sharp');

class PdfToolsService {
  /**
   * Merge multiple PDFs into one
   */
  async mergePdfs(pdfPaths, outputPath) {
    const mergedPdf = await PDFDocument.create();

    for (const p of pdfPaths) {
      const bytes = fs.readFileSync(p);
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach(page => mergedPdf.addPage(page));
    }

    const mergedBytes = await mergedPdf.save();
    fs.writeFileSync(outputPath, mergedBytes);
    return outputPath;
  }

  /**
   * Split PDF by page ranges or extract pages
   */
  async splitPdf(pdfPath, outputDir, pageRanges = null) {
    const bytes = fs.readFileSync(pdfPath);
    const srcPdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const totalPages = srcPdf.getPageCount();

    const results = [];
    const baseName = path.basename(pdfPath, '.pdf');

    if (!pageRanges) {
      // Split every page into separate file
      for (let i = 0; i < totalPages; i++) {
        const newPdf = await PDFDocument.create();
        const [copiedPage] = await newPdf.copyPages(srcPdf, [i]);
        newPdf.addPage(copiedPage);
        const outPath = path.join(outputDir, `${baseName}_page_${i + 1}.pdf`);
        fs.writeFileSync(outPath, await newPdf.save());
        results.push(outPath);
      }
    } else {
      // e.g., '1-3, 5'
      const indices = [];
      const parts = String(pageRanges).split(',');
      for (const part of parts) {
        const range = part.trim().split('-');
        if (range.length === 2) {
          const start = Math.max(1, parseInt(range[0])) - 1;
          const end = Math.min(totalPages, parseInt(range[1])) - 1;
          for (let p = start; p <= end; p++) indices.push(p);
        } else {
          const p = parseInt(range[0]) - 1;
          if (p >= 0 && p < totalPages) indices.push(p);
        }
      }

      const newPdf = await PDFDocument.create();
      const copiedPages = await newPdf.copyPages(srcPdf, indices);
      copiedPages.forEach(p => newPdf.addPage(p));
      const outPath = path.join(outputDir, `${baseName}_selected.pdf`);
      fs.writeFileSync(outPath, await newPdf.save());
      results.push(outPath);
    }

    return results;
  }

  /**
   * Rotate pages in PDF
   */
  async rotatePdf(pdfPath, outputPath, angle = 90) {
    const bytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = pdfDoc.getPages();

    pages.forEach(page => {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + angle) % 360));
    });

    const saved = await pdfDoc.save();
    fs.writeFileSync(outputPath, saved);
    return outputPath;
  }

  /**
   * Extract text from PDF
   */
  async extractText(pdfPath, outputPath) {
    const data = new Uint8Array(fs.readFileSync(pdfPath));
    const loadingTask = pdfjsLib.getDocument({ data });
    const doc = await loadingTask.promise;

    let fullText = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(' ');
      fullText += `--- Page ${i} ---\n` + pageText + '\n\n';
    }

    fs.writeFileSync(outputPath, fullText, 'utf8');
    return outputPath;
  }

  /**
   * Best-effort PDF to DOCX
   */
  async pdfToDocx(pdfPath, outputPath) {
    const data = new Uint8Array(fs.readFileSync(pdfPath));
    const loadingTask = pdfjsLib.getDocument({ data });
    const doc = await loadingTask.promise;

    const paragraphs = [
      new Paragraph({
        children: [
          new TextRun({
            text: 'Converted from PDF (Best-Effort Text Layout)',
            bold: true,
            italics: true,
            color: '666666'
          })
        ]
      })
    ];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(' ');

      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({ text: `Page ${i}`, bold: true, size: 28 })
          ]
        })
      );

      // Split by lines or paragraphs
      const lines = pageText.split(/(?<=\.|\?|\!)\s+/);
      for (const line of lines) {
        if (line.trim()) {
          paragraphs.push(
            new Paragraph({
              children: [new TextRun({ text: line.trim(), size: 22 })]
            })
          );
        }
      }
    }

    const docxObj = new Document({
      sections: [{ children: paragraphs }]
    });

    const buffer = await Packer.toBuffer(docxObj);
    fs.writeFileSync(outputPath, buffer);
    return outputPath;
  }

  /**
   * Compress PDF by resaving objects
   */
  async compressPdf(pdfPath, outputPath) {
    const bytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const saved = await pdfDoc.save({ useObjectStreams: true });
    fs.writeFileSync(outputPath, saved);
    return outputPath;
  }

  /**
   * PDF to images (render pages using pdfjs & sharp)
   */
  async pdfToImages(pdfPath, outputDir, format = 'png') {
    // Basic text snapshot fallback or canvas page render
    const data = new Uint8Array(fs.readFileSync(pdfPath));
    const loadingTask = pdfjsLib.getDocument({ data });
    const doc = await loadingTask.promise;
    const results = [];
    const baseName = path.basename(pdfPath, '.pdf');

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(' ');

      // Generate SVG text image snapshot
      const svg = `<svg width="800" height="1100" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="white"/>
        <text x="40" y="60" font-family="sans-serif" font-size="20" font-weight="bold" fill="#333">Page ${i}</text>
        <foreignObject x="40" y="90" width="720" height="950">
          <div xmlns="http://www.w3.org/1999/xhtml" style="font-family:sans-serif;font-size:14px;color:#222;line-height:1.6;white-space:pre-wrap;">
            ${pageText.substring(0, 1500)}
          </div>
        </foreignObject>
      </svg>`;

      const outPath = path.join(outputDir, `${baseName}_page_${i}.${format}`);
      if (format === 'jpg' || format === 'jpeg') {
        await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(outPath);
      } else {
        await sharp(Buffer.from(svg)).png().toFile(outPath);
      }
      results.push(outPath);
    }

    return results;
  }
}

module.exports = new PdfToolsService();
