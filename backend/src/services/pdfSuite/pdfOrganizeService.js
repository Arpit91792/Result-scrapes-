const fs = require('fs');
const path = require('path');
const { PDFDocument, degrees } = require('pdf-lib');
const sharp = require('sharp');
const PDFDocKit = require('pdfkit');
const archiver = require('archiver');

class PdfOrganizeService {
  /**
   * TOOL 1: Merge multiple PDFs in exact specified order with password support and validation
   */
  async merge(pdfItems, outputPath) {
    // pdfItems can be array of paths or array of { path, password }
    const mergedPdf = await PDFDocument.create();
    let totalPagesMerged = 0;

    for (let i = 0; i < pdfItems.length; i++) {
      const item = typeof pdfItems[i] === 'string' ? { path: pdfItems[i] } : pdfItems[i];
      const fileBytes = fs.readFileSync(item.path);

      let pdfDoc;
      try {
        pdfDoc = await PDFDocument.load(fileBytes, {
          password: item.password || undefined,
          ignoreEncryption: false
        });
      } catch (err) {
        if (err.message && err.message.includes('encrypted')) {
          throw new Error(`File "${path.basename(item.path)}" is password protected. Please provide its password.`);
        }
        // Fallback to ignore encryption if possible
        pdfDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
      }

      const count = pdfDoc.getPageCount();
      const pageIndices = Array.from({ length: count }, (_, idx) => idx);
      const copiedPages = await mergedPdf.copyPages(pdfDoc, pageIndices);
      copiedPages.forEach(p => mergedPdf.addPage(p));
      totalPagesMerged += count;
    }

    if (totalPagesMerged === 0) {
      throw new Error('No pages were found to merge.');
    }

    const mergedBytes = await mergedPdf.save({ useObjectStreams: true });
    fs.writeFileSync(outputPath, mergedBytes);

    // Validate generated output
    const testDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    if (testDoc.getPageCount() !== totalPagesMerged) {
      throw new Error('Merge validation failed: page count mismatch.');
    }

    return { outputPath, pageCount: testDoc.getPageCount(), size: mergedBytes.length };
  }

  /**
   * TOOL 2: Split PDF with all 5 modes:
   * Mode A: Custom ranges (e.g. 1-3, 4-6)
   * Mode B: Extract every page into separate PDF
   * Mode C: Extract selected pages
   * Mode D: Split after every N pages
   * Options: mergeAllIntoOne or output as ZIP
   */
  async split(pdfPath, outputDir, options = {}) {
    const {
      mode = 'ranges', // 'ranges' | 'all' | 'selected' | 'everyN'
      pageRanges = '', // "1-3, 5"
      selectedPages = [], // [1, 3, 5]
      nPages = 1,
      mergeOutput = false, // merge ranges into one output PDF
      password = ''
    } = options;

    const fileBytes = fs.readFileSync(pdfPath);
    const srcDoc = await PDFDocument.load(fileBytes, {
      password: password || undefined,
      ignoreEncryption: true
    });
    const totalPages = srcDoc.getPageCount();
    const baseName = path.basename(pdfPath, path.extname(pdfPath));
    const createdFiles = [];

    // Helper: parse range string like "1-3, 5"
    const parseRanges = (str) => {
      const parts = String(str).split(',').map(s => s.trim()).filter(Boolean);
      const ranges = [];
      for (const p of parts) {
        if (p.includes('-')) {
          const [startStr, endStr] = p.split('-');
          const start = parseInt(startStr);
          const end = parseInt(endStr);
          if (isNaN(start) || isNaN(end) || start < 1 || end > totalPages || start > end) {
            throw new Error(`Invalid page range "${p}". Document has ${totalPages} pages.`);
          }
          ranges.push({ name: `pages_${start}-${end}`, indices: Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i) });
        } else {
          const num = parseInt(p);
          if (isNaN(num) || num < 1 || num > totalPages) {
            throw new Error(`Invalid page number "${p}". Document has ${totalPages} pages.`);
          }
          ranges.push({ name: `page_${num}`, indices: [num - 1] });
        }
      }
      return ranges;
    };

    let splitGroups = []; // Array of { name, indices }

    if (mode === 'all') {
      for (let i = 0; i < totalPages; i++) {
        splitGroups.push({ name: `page_${i + 1}`, indices: [i] });
      }
    } else if (mode === 'everyN') {
      const step = Math.max(1, parseInt(nPages) || 1);
      for (let i = 0; i < totalPages; i += step) {
        const end = Math.min(i + step, totalPages);
        const indices = Array.from({ length: end - i }, (_, k) => i + k);
        splitGroups.push({ name: `pages_${i + 1}-${end}`, indices });
      }
    } else if (mode === 'selected') {
      const validPages = (Array.isArray(selectedPages) ? selectedPages : String(selectedPages).split(','))
        .map(p => parseInt(p))
        .filter(p => !isNaN(p) && p >= 1 && p <= totalPages);
      if (validPages.length === 0) throw new Error('No valid pages selected for extraction.');
      splitGroups.push({ name: `extracted_pages`, indices: validPages.map(p => p - 1) });
    } else {
      // mode === 'ranges'
      if (!pageRanges || pageRanges.trim() === '') {
        // Default to split all pages if empty
        for (let i = 0; i < totalPages; i++) {
          splitGroups.push({ name: `page_${i + 1}`, indices: [i] });
        }
      } else {
        splitGroups = parseRanges(pageRanges);
      }
    }

    if (mergeOutput && splitGroups.length > 0) {
      // Merge all grouped pages into a single output PDF
      const combinedDoc = await PDFDocument.create();
      const allIndices = [];
      splitGroups.forEach(g => g.indices.forEach(idx => {
        if (!allIndices.includes(idx)) allIndices.push(idx);
      }));

      const copied = await combinedDoc.copyPages(srcDoc, allIndices);
      copied.forEach(p => combinedDoc.addPage(p));

      const outName = `${baseName}_split_merged.pdf`;
      const outPath = path.join(outputDir, outName);
      fs.writeFileSync(outPath, await combinedDoc.save({ useObjectStreams: true }));
      return { outputPath: outPath, pageCount: combinedDoc.getPageCount(), isZip: false };
    }

    // Otherwise generate individual files
    for (const grp of splitGroups) {
      const subDoc = await PDFDocument.create();
      const copied = await subDoc.copyPages(srcDoc, grp.indices);
      copied.forEach(p => subDoc.addPage(p));

      const outName = `${baseName}_${grp.name}.pdf`;
      const outPath = path.join(outputDir, outName);
      fs.writeFileSync(outPath, await subDoc.save({ useObjectStreams: true }));
      createdFiles.push({ path: outPath, name: outName });
    }

    if (createdFiles.length === 1) {
      return { outputPath: createdFiles[0].path, pageCount: 1, isZip: false };
    }

    // If multiple files, create a ZIP archive
    const zipName = `${baseName}_split_bundle.zip`;
    const zipPath = path.join(outputDir, zipName);

    await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });
      output.on('close', resolve);
      archive.on('error', reject);
      archive.pipe(output);
      createdFiles.forEach(f => archive.file(f.path, { name: f.name }));
      archive.finalize();
    });

    return { outputPath: zipPath, pageCount: createdFiles.length, isZip: true, fileCount: createdFiles.length };
  }
}

module.exports = new PdfOrganizeService();
