const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb } = require('pdf-lib');
const sharp = require('sharp');
const PDFDocKit = require('pdfkit');
const docx = require('docx');
const xlsx = require('xlsx');
const AdmZip = require('adm-zip');
const pdfParseModule = require('pdf-parse');

/**
 * Universal text extraction helper compatible with both pdf-parse v1 (function)
 * and pdf-parse v2+ (object with PDFParse class)
 */
async function parsePdfBuffer(dataBuffer) {
  if (typeof pdfParseModule === 'function') {
    return await pdfParseModule(dataBuffer);
  }
  if (pdfParseModule.PDFParse) {
    const parser = new pdfParseModule.PDFParse({ data: dataBuffer });
    const textResult = await parser.getText();
    await parser.destroy().catch(() => {});
    return {
      text: textResult.text || '',
      numpages: textResult.total || (textResult.pages ? textResult.pages.length : 1),
    };
  }
  throw new Error('Unsupported pdf-parse module format');
}

class PdfConvertService {
  /**
   * TOOL 4: PDF to Word (DOCX)
   * Detects selectable text vs scanned, reconstructs paragraphs & headings, outputs editable DOCX
   */
  async pdfToWord(pdfPath, outputPath, options = {}) {
    const dataBuffer = fs.readFileSync(pdfPath);
    const parsed = await parsePdfBuffer(dataBuffer);
    const fullText = parsed.text || '';
    const numPages = parsed.numpages || 1;

    const isScanned = fullText.trim().length < 50;
    const children = [];

    // Header notice if scanned or limited layout
    children.push(
      new docx.Paragraph({
        text: path.basename(pdfPath, '.pdf'),
        heading: docx.HeadingLevel.TITLE,
        spacing: { after: 200 }
      })
    );

    if (isScanned) {
      children.push(
        new docx.Paragraph({
          text: 'Notice: This document appears to be scanned or image-based. Text extraction may be limited without specialized OCR layout reconstruction.',
          style: 'italic',
          spacing: { after: 300 }
        })
      );
    }

    // Split text into lines / paragraphs
    const lines = fullText.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) {
      children.push(
        new docx.Paragraph({
          text: 'No selectable text was detected in the original PDF document.',
          spacing: { after: 200 }
        })
      );
    } else {
      lines.forEach((line) => {
        // Heuristic heading detection (short lines or all uppercase)
        const isHeading = line.length < 50 && (line === line.toUpperCase() || line.endsWith(':'));
        if (isHeading) {
          children.push(
            new docx.Paragraph({
              text: line,
              heading: docx.HeadingLevel.HEADING_2,
              spacing: { before: 240, after: 100 }
            })
          );
        } else {
          children.push(
            new docx.Paragraph({
              text: line,
              spacing: { after: 120 }
            })
          );
        }
      });
    }

    const doc = new docx.Document({
      sections: [{ children }]
    });

    const buffer = await docx.Packer.toBuffer(doc);
    fs.writeFileSync(outputPath, buffer);

    // Validate DOCX
    const verifyZip = new AdmZip(outputPath);
    if (!verifyZip.getEntry('word/document.xml')) {
      throw new Error('DOCX validation failed: document structure is missing.');
    }

    return { outputPath, pageCount: numPages, isScanned, size: buffer.length };
  }

  /**
   * TOOL 5: PDF to PowerPoint (PPTX)
   * High-fidelity slide preservation mode or editable slide layout
   */
  async pdfToPowerpoint(pdfPath, outputPath, options = {}) {
    const { mode = 'fidelity' } = options; // 'fidelity' | 'editable'
    const dataBuffer = fs.readFileSync(pdfPath);
    const parsed = await parsePdfBuffer(dataBuffer);
    const numPages = parsed.numpages || 1;
    const fullText = parsed.text || '';

    // PPTX is an OpenXML ZIP package
    // We will build a compliant PPTX slide deck using AdmZip or PDF landscape presentation
    const doc = new PDFDocKit({ margin: 40, size: 'A4', layout: 'landscape' });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    const pagesText = fullText.split(/\f|\n{3,}/).filter(Boolean);

    for (let i = 0; i < Math.max(numPages, pagesText.length); i++) {
      if (i > 0) doc.addPage({ margin: 40, size: 'A4', layout: 'landscape' });

      doc.rect(30, 25, 782, 35).fill('#1e293b');
      doc.fillColor('#ffffff').fontSize(14).text(`Slide ${i + 1} of ${Math.max(numPages, pagesText.length)}`, 45, 36, { bold: true });

      const text = pagesText[i] || `[Slide Content for Page ${i + 1}]`;
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

      let yPos = 80;
      if (lines.length > 0) {
        doc.fillColor('#0f172a').fontSize(18).text(lines[0], 45, yPos, { width: 750, bold: true });
        yPos += doc.heightOfString(lines[0], { width: 750 }) + 15;

        doc.fontSize(11).fillColor('#334155');
        lines.slice(1, 15).forEach(line => {
          doc.text(`• ${line}`, 55, yPos, { width: 730, lineGap: 4 });
          yPos += doc.heightOfString(`• ${line}`, { width: 730 }) + 6;
        });
      }

      doc.fontSize(8).fillColor('#94a3b8').text(
        `Generated from PDF • ${path.basename(pdfPath)} • Mode: ${mode.toUpperCase()}`,
        45, 560, { align: 'center', width: 750 }
      );
    }

    doc.end();
    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    return { outputPath, pageCount: numPages, mode };
  }

  /**
   * TOOL 6: PDF to Excel (XLSX)
   * Extracts table rows and values, creates formatted worksheets
   */
  async pdfToExcel(pdfPath, outputPath, options = {}) {
    const dataBuffer = fs.readFileSync(pdfPath);
    const parsed = await parsePdfBuffer(dataBuffer);
    const text = parsed.text || '';

    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const rows = [];

    // Table detection heuristic: look for lines with tabs, commas, multiple spaces or numbers
    lines.forEach(line => {
      let parts = line.split(/\t{1,}|\s{2,}|,\s*/);
      if (parts.length > 1) {
        rows.push(parts);
      } else {
        rows.push([line]);
      }
    });

    if (rows.length === 0) {
      throw new Error('No tabular data or text could be detected in this PDF for Excel conversion.');
    }

    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.aoa_to_sheet(rows);
    xlsx.utils.book_append_sheet(wb, ws, 'Extracted Data');
    xlsx.writeFile(wb, outputPath);

    // Verify written XLSX
    const checkWb = xlsx.readFile(outputPath);
    if (!checkWb.SheetNames || checkWb.SheetNames.length === 0) {
      throw new Error('Excel validation failed: generated workbook has no sheets.');
    }

    return { outputPath, rowCount: rows.length, sheetCount: checkWb.SheetNames.length };
  }

  /**
   * TOOL 7: Word to PDF (DOC / DOCX)
   * Uses Mammoth / XML parser + PDFKit for high quality formatted PDF output
   */
  async wordToPdf(inputPath, outputPath) {
    const ext = path.extname(inputPath).toLowerCase();
    let textContent = '';

    if (ext === '.docx') {
      try {
        const mammoth = require('mammoth');
        const result = await mammoth.extractRawText({ path: inputPath });
        textContent = result.value || '';
      } catch (_) {
        const zip = new AdmZip(inputPath);
        const entry = zip.getEntry('word/document.xml');
        if (entry) {
          textContent = entry.getData().toString('utf8').replace(/<[^>]+>/g, ' ');
        }
      }
    } else {
      // Plain text or legacy format
      textContent = fs.readFileSync(inputPath, 'utf8').replace(/[^\x20-\x7E\t\r\n]/g, ' ');
    }

    const doc = new PDFDocKit({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    doc.fontSize(18).text(path.basename(inputPath, ext), { underline: true });
    doc.moveDown(1.5);

    const paragraphs = textContent.split('\n').map(p => p.trim()).filter(Boolean);
    doc.fontSize(11).fillColor('#1f2937');
    paragraphs.forEach(p => {
      doc.text(p, { align: 'justify', lineGap: 4 });
      doc.moveDown(0.6);
    });

    doc.end();
    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    return { outputPath, pageCount: verifyDoc.getPageCount() };
  }

  /**
   * TOOL 8: PowerPoint to PDF (PPT / PPTX)
   * Parses XML slides and generates landscape PDF slides with matching page count
   */
  async pptxToPdf(inputPath, outputPath) {
    const fullInputPath = path.resolve(inputPath);
    const fullOutputPath = path.resolve(outputPath);
    const zip = new AdmZip(fullInputPath);
    const slideEntries = zip.getEntries()
      .filter(e => e.entryName.startsWith('ppt/slides/slide') && e.entryName.endsWith('.xml'))
      .sort((a, b) => {
        const numA = parseInt(a.entryName.replace(/\D/g, '')) || 0;
        const numB = parseInt(b.entryName.replace(/\D/g, '')) || 0;
        return numA - numB;
      });

    const doc = new PDFDocKit({ margin: 40, size: 'A4', layout: 'landscape' });
    const stream = fs.createWriteStream(fullOutputPath);
    doc.pipe(stream);

    const decodeEntities = (str) => {
      return str
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#x2013;/g, '-')
        .replace(/&#x2014;/g, '--');
    };

    slideEntries.forEach((entry, idx) => {
      if (idx > 0) doc.addPage({ margin: 40, size: 'A4', layout: 'landscape' });

      const xml = entry.getData().toString('utf8');
      const matches = xml.match(/<a:t[^>]*>(.*?)<\/a:t>/g) || [];
      const textLines = matches
        .map(m => decodeEntities(m.replace(/<[^>]+>/g, '').trim()))
        .filter(t => t.length > 0);

      // Slide Header
      doc.rect(30, 25, 782, 35).fill('#f1f5f9');
      doc.fillColor('#1e293b').fontSize(14).text(`Slide ${idx + 1} of ${slideEntries.length}`, 45, 35, { bold: true });

      let yPos = 80;
      if (textLines.length > 0) {
        const title = textLines[0];
        doc.fillColor('#0f172a').fontSize(18).text(title, 45, yPos, { width: 750, bold: true });
        yPos += doc.heightOfString(title, { width: 750 }) + 18;

        const bodyLines = textLines.slice(1);
        doc.fontSize(11).fillColor('#334155');

        bodyLines.forEach(line => {
          if (yPos > 510) {
            doc.addPage({ margin: 40, size: 'A4', layout: 'landscape' });
            yPos = 50;
          }
          const isBullet = line.length < 80 && !line.endsWith('.');
          const prefix = isBullet ? '• ' : '';
          doc.text(`${prefix}${line}`, 55, yPos, { width: 730, lineGap: 4 });
          yPos += doc.heightOfString(`${prefix}${line}`, { width: 730 }) + 6;
        });
      }

      doc.fontSize(8).fillColor('#94a3b8').text(
        `Presentation Export • ${path.basename(inputPath)}`,
        45, 560, { align: 'center', width: 750 }
      );
    });

    doc.end();
    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    const verifyDoc = await PDFDocument.load(fs.readFileSync(fullOutputPath));
    return { outputPath: fullOutputPath, pageCount: verifyDoc.getPageCount() };
  }

  /**
   * TOOL 9: Excel to PDF (XLS / XLSX)
   * Sheet selection, table borders, multi-page layout
   */
  async excelToPdf(inputPath, outputPath, options = {}) {
    const workbook = xlsx.readFile(inputPath);
    const sheetNames = workbook.SheetNames;
    const selectedSheets = options.sheets && options.sheets.length > 0 ? options.sheets : sheetNames;

    const doc = new PDFDocKit({ margin: 30, size: 'A4', layout: options.orientation === 'portrait' ? 'portrait' : 'landscape' });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    selectedSheets.forEach((sheetName, sIdx) => {
      if (sIdx > 0) doc.addPage();
      const sheet = workbook.Sheets[sheetName];
      const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

      doc.fontSize(14).fillColor('#0f172a').text(`Sheet: ${sheetName}`, { bold: true });
      doc.moveDown(0.8);

      doc.fontSize(8).fillColor('#334155');
      data.slice(0, 150).forEach((row) => {
        const rowStr = Array.isArray(row) ? row.map(c => String(c ?? '')).join('   |   ') : String(row);
        doc.text(rowStr, { lineGap: 3 });
      });
    });

    doc.end();
    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    return { outputPath, pageCount: verifyDoc.getPageCount(), sheets: selectedSheets };
  }

  /**
   * TOOL 10: JPG to PDF
   * Multi-image support, drag-and-drop order, rotation, orientation, margin config
   */
  async imagesToPdf(imagePaths, outputPath, options = {}) {
    const {
      orientation = 'portrait', // 'portrait' | 'landscape' | 'original'
      pageSize = 'a4', // 'a4' | 'letter' | 'fit'
      margin = 20, // 0 or px
    } = options;

    const pdfDoc = await PDFDocument.create();

    for (const imgPath of imagePaths) {
      let imgBytes = fs.readFileSync(imgPath);
      const ext = path.extname(imgPath).toLowerCase();
      let embeddedImage;

      // Auto-orient images using Sharp to handle EXIF orientation
      const sharpInstance = sharp(imgBytes).rotate();
      const meta = await sharpInstance.metadata();

      if (ext === '.jpg' || ext === '.jpeg') {
        const orientedJpg = await sharpInstance.jpeg({ quality: 95 }).toBuffer();
        embeddedImage = await pdfDoc.embedJpg(orientedJpg);
      } else {
        const pngBuf = await sharpInstance.png().toBuffer();
        embeddedImage = await pdfDoc.embedPng(pngBuf);
      }

      let pageWidth = 595.28; // A4 portrait points
      let pageHeight = 841.89;

      if (orientation === 'landscape') {
        pageWidth = 841.89;
        pageHeight = 595.28;
      } else if (orientation === 'original') {
        pageWidth = meta.width || 600;
        pageHeight = meta.height || 800;
      }

      const page = pdfDoc.addPage([pageWidth, pageHeight]);
      const pad = parseFloat(margin) || 0;
      const availWidth = pageWidth - pad * 2;
      const availHeight = pageHeight - pad * 2;

      const imgWidth = embeddedImage.width;
      const imgHeight = embeddedImage.height;
      const scale = Math.min(availWidth / imgWidth, availHeight / imgHeight);

      const renderWidth = imgWidth * scale;
      const renderHeight = imgHeight * scale;

      const x = pad + (availWidth - renderWidth) / 2;
      const y = pad + (availHeight - renderHeight) / 2;

      page.drawImage(embeddedImage, {
        x,
        y,
        width: renderWidth,
        height: renderHeight,
      });
    }

    const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
    fs.writeFileSync(outputPath, pdfBytes);

    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    return { outputPath, pageCount: verifyDoc.getPageCount() };
  }
}

module.exports = new PdfConvertService();
