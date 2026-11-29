const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

class SpreadsheetConversionService {
  async convert(inputPath, outputPath, sourceFormat, targetFormat, options = {}) {
    const src = sourceFormat.toLowerCase();
    const tgt = targetFormat.toLowerCase();

    // Read workbook with xlsx
    const workbook = xlsx.readFile(inputPath, { cellDates: true });
    const sheetNames = workbook.SheetNames;
    if (!sheetNames || sheetNames.length === 0) {
      throw new Error('Workbook contains no sheets.');
    }

    // Selected sheet or default to first
    const sheetName = options.sheetName && sheetNames.includes(options.sheetName)
      ? options.sheetName
      : sheetNames[0];

    const currentSheet = workbook.Sheets[sheetName];

    // ── XLSX / XLS / ODS to CSV ──
    if (tgt === 'csv') {
      const csvData = xlsx.utils.sheet_to_csv(currentSheet);
      fs.writeFileSync(outputPath, csvData, 'utf8');
      return outputPath;
    }

    // ── XLSX / XLS / ODS to TSV ──
    if (tgt === 'tsv') {
      const tsvData = xlsx.utils.sheet_to_csv(currentSheet, { FS: '\t' });
      fs.writeFileSync(outputPath, tsvData, 'utf8');
      return outputPath;
    }

    // ── CSV / TSV to XLSX / XLS / ODS ──
    if ((src === 'csv' || src === 'tsv') && (tgt === 'xlsx' || tgt === 'ods' || tgt === 'xls')) {
      const bookType = tgt === 'xls' ? 'biff8' : (tgt === 'ods' ? 'ods' : 'xlsx');
      xlsx.writeFile(workbook, outputPath, { bookType });
      return outputPath;
    }

    // ── XLSX <-> ODS or XLS -> XLSX ──
    if (tgt === 'xlsx' || tgt === 'ods' || tgt === 'xls') {
      const bookType = tgt === 'xls' ? 'biff8' : (tgt === 'ods' ? 'ods' : 'xlsx');
      xlsx.writeFile(workbook, outputPath, { bookType });
      return outputPath;
    }

    // ── Spreadsheet to PDF (Render sheet tables to clean PDF) ──
    if (tgt === 'pdf') {
      const rows = xlsx.utils.sheet_to_json(currentSheet, { header: 1 });
      return this.renderTableToPdf(rows, sheetName, outputPath);
    }

    throw new Error(`Unsupported spreadsheet conversion: ${src.toUpperCase()} to ${tgt.toUpperCase()}`);
  }

  renderTableToPdf(rows, sheetTitle, outputPath) {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      doc.fontSize(14).font('Helvetica-Bold').text(`Sheet: ${sheetTitle}`, { align: 'left' });
      doc.moveDown(0.5);

      if (!rows || rows.length === 0) {
        doc.fontSize(10).font('Helvetica').text('(Sheet is empty)');
        doc.end();
        stream.on('finish', () => resolve(outputPath));
        return;
      }

      // Calculate max columns
      const maxCols = Math.min(12, Math.max(...rows.slice(0, 100).map(r => (r ? r.length : 0))));
      const colWidth = (doc.page.width - 60) / Math.max(1, maxCols);

      doc.fontSize(8).font('Helvetica');

      let currentY = doc.y;
      for (let r = 0; r < Math.min(rows.length, 250); r++) {
        const row = rows[r] || [];
        if (currentY > doc.page.height - 40) {
          doc.addPage({ margin: 30, size: 'A4', layout: 'landscape' });
          currentY = 30;
        }

        const isHeader = r === 0;
        doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica');

        for (let c = 0; c < maxCols; c++) {
          const val = row[c] !== undefined && row[c] !== null ? String(row[c]) : '';
          doc.text(val.substring(0, 25), 30 + (c * colWidth), currentY, {
            width: colWidth - 4,
            height: 12,
            ellipsis: true
          });
        }
        currentY += 14;
      }

      doc.end();
      stream.on('finish', () => resolve(outputPath));
      stream.on('error', reject);
    });
  }
}

module.exports = new SpreadsheetConversionService();
