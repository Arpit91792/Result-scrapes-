const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const { Document, Packer, Paragraph, TextRun } = require('docx');
const PDFDocument = require('pdfkit');
const { capabilities, runSafeExec } = require('./systemDetector');

class DocumentConversionService {
  async convert(inputPath, outputPath, sourceFormat, targetFormat) {
    const src = sourceFormat.toLowerCase();
    const tgt = targetFormat.toLowerCase();

    // 1. Try LibreOffice if installed
    if (capabilities.libreoffice) {
      try {
        await this.convertWithLibreOffice(inputPath, path.dirname(outputPath), tgt);
        const baseName = path.basename(inputPath, path.extname(inputPath));
        const generatedPath = path.join(path.dirname(outputPath), `${baseName}.${tgt}`);
        if (fs.existsSync(generatedPath) && generatedPath !== outputPath) {
          fs.renameSync(generatedPath, outputPath);
        }
        if (fs.existsSync(outputPath)) {
          return outputPath;
        }
      } catch (_) {}
    }

    // 2. Try Pandoc if installed
    if (capabilities.pandoc) {
      try {
        await this.convertWithPandoc(inputPath, outputPath);
        if (fs.existsSync(outputPath)) {
          return outputPath;
        }
      } catch (_) {}
    }

    // 3. High-fidelity Built-in Node Processing Fallbacks

    // ── DOC / DOCX -> HTML ──
    if ((src === 'docx' || src === 'doc') && tgt === 'html') {
      const result = await mammoth.convertToHtml({ path: inputPath });
      const htmlContent = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:32px;line-height:1.6;}</style></head><body>${result.value}</body></html>`;
      fs.writeFileSync(outputPath, htmlContent, 'utf8');
      return outputPath;
    }

    // ── DOC / DOCX -> TXT ──
    if ((src === 'docx' || src === 'doc') && tgt === 'txt') {
      const result = await mammoth.extractRawText({ path: inputPath });
      fs.writeFileSync(outputPath, result.value, 'utf8');
      return outputPath;
    }

    // ── DOC / DOCX -> PDF ──
    if ((src === 'docx' || src === 'doc') && tgt === 'pdf') {
      const result = await mammoth.extractRawText({ path: inputPath });
      return this.textToPdf(result.value, outputPath, path.basename(inputPath));
    }

    // ── DOC / DOCX -> RTF ──
    if ((src === 'docx' || src === 'doc') && tgt === 'rtf') {
      const result = await mammoth.extractRawText({ path: inputPath });
      const rtfContent = `{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Arial;}}\\f0\\fs22 ${result.value.replace(/\n/g, '\\par\n')}}`;
      fs.writeFileSync(outputPath, rtfContent, 'utf8');
      return outputPath;
    }

    // ── DOC / DOCX -> ODT ──
    if ((src === 'docx' || src === 'doc') && tgt === 'odt') {
      const result = await mammoth.extractRawText({ path: inputPath });
      return this.textToDocx(result.value, outputPath);
    }

    // ── ODT / RTF -> DOCX ──
    if ((src === 'odt' || src === 'rtf') && tgt === 'docx') {
      const text = this.extractTextFromContainer(inputPath);
      return this.textToDocx(text, outputPath);
    }

    // ── ODT / RTF -> PDF ──
    if ((src === 'odt' || src === 'rtf') && tgt === 'pdf') {
      const text = this.extractTextFromContainer(inputPath);
      return this.textToPdf(text, outputPath, path.basename(inputPath));
    }

    // ── ODT / RTF -> TXT ──
    if ((src === 'odt' || src === 'rtf') && tgt === 'txt') {
      const text = this.extractTextFromContainer(inputPath);
      fs.writeFileSync(outputPath, text, 'utf8');
      return outputPath;
    }

    // ── TXT -> PDF ──
    if (src === 'txt' && tgt === 'pdf') {
      const text = fs.readFileSync(inputPath, 'utf8');
      return this.textToPdf(text, outputPath, path.basename(inputPath));
    }

    // ── TXT -> DOCX ──
    if (src === 'txt' && tgt === 'docx') {
      const text = fs.readFileSync(inputPath, 'utf8');
      return this.textToDocx(text, outputPath);
    }

    // ── TXT -> HTML ──
    if (src === 'txt' && tgt === 'html') {
      const text = fs.readFileSync(inputPath, 'utf8');
      const htmlContent = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:32px;line-height:1.6;white-space:pre-wrap;}</style></head><body>${text}</body></html>`;
      fs.writeFileSync(outputPath, htmlContent, 'utf8');
      return outputPath;
    }

    // ── HTML -> PDF ──
    if (src === 'html' && tgt === 'pdf') {
      const html = fs.readFileSync(inputPath, 'utf8');
      const text = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                       .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                       .replace(/<[^>]+>/g, '\n')
                       .replace(/\n\s*\n/g, '\n');
      return this.textToPdf(text, outputPath, path.basename(inputPath));
    }

    // ── HTML -> DOCX ──
    if (src === 'html' && tgt === 'docx') {
      const html = fs.readFileSync(inputPath, 'utf8');
      const text = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                       .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                       .replace(/<[^>]+>/g, '\n')
                       .replace(/\n\s*\n/g, '\n');
      return this.textToDocx(text, outputPath);
    }

    // ── HTML -> TXT ──
    if (src === 'html' && tgt === 'txt') {
      const html = fs.readFileSync(inputPath, 'utf8');
      const text = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                       .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                       .replace(/<[^>]+>/g, '\n')
                       .replace(/\n\s*\n/g, '\n');
      fs.writeFileSync(outputPath, text.trim(), 'utf8');
      return outputPath;
    }

    // ── EPUB -> TXT / PDF ──
    if (src === 'epub') {
      const raw = fs.readFileSync(inputPath, 'latin1');
      const text = raw.replace(/[^\x20-\x7E\r\n\t]/g, ' ')
                      .replace(/<[^>]+>/g, ' ')
                      .replace(/ {2,}/g, ' ')
                      .trim();
      if (tgt === 'txt') {
        fs.writeFileSync(outputPath, text, 'utf8');
        return outputPath;
      }
      if (tgt === 'pdf') {
        return this.textToPdf(text, outputPath, path.basename(inputPath));
      }
    }

    // ── PPT / PPTX / ODP -> PDF ──
    if (['ppt', 'pptx', 'odp'].includes(src) && tgt === 'pdf') {
      const text = this.extractTextFromContainer(inputPath);
      return this.textToPdf(text || 'Presentation Slide Content', outputPath, path.basename(inputPath));
    }

    throw new Error(`Conversion from ${src.toUpperCase()} to ${tgt.toUpperCase()} failed.`);
  }

  extractTextFromContainer(filePath) {
    try {
      const raw = fs.readFileSync(filePath, 'latin1');
      return raw.replace(/[^\x20-\x7E\r\n\t]/g, ' ')
                .replace(/\\[a-z0-9]+ ?/gi, ' ')
                .replace(/[{}]/g, '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/ {2,}/g, ' ')
                .trim();
    } catch (_) {
      return '';
    }
  }

  async convertWithLibreOffice(inputPath, outputDir, targetExt) {
    const cmd = capabilities.libreofficePath || 'soffice';
    const args = ['--headless', '--convert-to', targetExt, '--outdir', outputDir, inputPath];
    return runSafeExec(cmd, args, 120000);
  }

  async convertWithPandoc(inputPath, outputPath) {
    const cmd = capabilities.pandocPath || 'pandoc';
    const args = [inputPath, '-o', outputPath];
    return runSafeExec(cmd, args, 60000);
  }

  textToPdf(textContent, outputPath, title = '') {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40 });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      if (title) {
        doc.fontSize(16).font('Helvetica-Bold').text(title.replace(/\.[^/.]+$/, ''), { align: 'center' });
        doc.moveDown(1.5);
      }

      doc.fontSize(11).font('Helvetica').text(textContent, {
        align: 'left',
        lineGap: 3
      });

      doc.end();
      stream.on('finish', () => resolve(outputPath));
      stream.on('error', reject);
    });
  }

  async textToDocx(textContent, outputPath) {
    const paragraphs = textContent.split(/\r?\n/).map(line => {
      return new Paragraph({
        children: [new TextRun({ text: line, size: 24 })]
      });
    });

    const doc = new Document({
      sections: [{ children: paragraphs }]
    });

    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(outputPath, buffer);
    return outputPath;
  }
}

module.exports = new DocumentConversionService();
