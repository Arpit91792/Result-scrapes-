const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const sharp = require('sharp');
const AdmZip = require('adm-zip');

/**
 * Check magic bytes / signature of a file
 */
function detectMagic(filePath) {
  const buf = Buffer.alloc(16);
  const fd = fs.openSync(filePath, 'r');
  fs.readSync(fd, buf, 0, 16, 0);
  fs.closeSync(fd);

  // PDF: %PDF-
  if (buf.slice(0, 4).toString('ascii') === '%PDF') {
    return { ext: 'pdf', mime: 'application/pdf', valid: true };
  }

  // ZIP / DOCX / PPTX / XLSX: 50 4B 03 04
  if (buf[0] === 0x50 && buf[1] === 0x4B && buf[2] === 0x03 && buf[3] === 0x04) {
    return { ext: 'zip_family', mime: 'application/zip', valid: true };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) {
    return { ext: 'jpg', mime: 'image/jpeg', valid: true };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png', valid: true };
  }

  // TIFF: 49 49 2A 00 or 4D 4D 00 2A
  if ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2A && buf[3] === 0x00) ||
      (buf[0] === 0x4D && buf[1] === 0x4D && buf[2] === 0x00 && buf[3] === 0x2A)) {
    return { ext: 'tiff', mime: 'image/tiff', valid: true };
  }

  // BMP: 42 4D
  if (buf[0] === 0x42 && buf[1] === 0x4D) {
    return { ext: 'bmp', mime: 'image/bmp', valid: true };
  }

  // GIF: GIF87a or GIF89a
  if (buf.slice(0, 3).toString('ascii') === 'GIF') {
    return { ext: 'gif', mime: 'image/gif', valid: true };
  }

  return { ext: 'unknown', mime: 'application/octet-stream', valid: false };
}

/**
 * Validate an uploaded file for a specific PDF Tool
 */
async function validateAndInspectFile(filePath, originalName) {
  const stats = fs.statSync(filePath);
  const size = stats.size;
  const ext = path.extname(originalName).toLowerCase();
  const magic = detectMagic(filePath);

  let pageCount = 1;
  let isEncrypted = false;
  let canOpen = true;
  let structureValid = true;
  let error = null;

  if (ext === '.pdf') {
    try {
      const fileBytes = fs.readFileSync(filePath);
      try {
        const doc = await PDFDocument.load(fileBytes);
        pageCount = doc.getPageCount();
        isEncrypted = false;
      } catch (loadErr) {
        if (loadErr.message && (loadErr.message.includes('encrypted') || loadErr.message.includes('password'))) {
          isEncrypted = true;
          // Try loading with ignoreEncryption to count pages
          try {
            const encDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
            pageCount = encDoc.getPageCount();
          } catch (_) {
            pageCount = 1;
          }
        } else {
          structureValid = false;
          canOpen = false;
          error = 'Corrupted or invalid PDF structure.';
        }
      }
    } catch (e) {
      structureValid = false;
      canOpen = false;
      error = e.message;
    }
  } else if (['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tiff'].includes(ext)) {
    try {
      const meta = await sharp(filePath).metadata();
      pageCount = 1;
      structureValid = !!meta.width;
    } catch (e) {
      structureValid = false;
      error = 'Invalid image file format.';
    }
  } else if (['.docx', '.pptx', '.xlsx'].includes(ext)) {
    try {
      const zip = new AdmZip(filePath);
      const entries = zip.getEntries();
      structureValid = entries.length > 0;
      if (ext === '.pptx') {
        const slides = entries.filter(e => e.entryName.startsWith('ppt/slides/slide') && e.entryName.endsWith('.xml'));
        pageCount = Math.max(1, slides.length);
      } else {
        pageCount = 1;
      }
    } catch (e) {
      structureValid = false;
      error = `Corrupt or invalid ${ext.toUpperCase()} archive.`;
    }
  }

  return {
    originalName,
    size,
    ext,
    mime: magic.mime,
    structureValid,
    isEncrypted,
    pageCount,
    canOpen,
    error,
  };
}

module.exports = {
  detectMagic,
  validateAndInspectFile,
};
