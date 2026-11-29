const fs = require('fs');
const { PDFDocument, degrees, rgb, StandardFonts } = require('pdf-lib');

class PdfEditService {
  /**
   * TOOL 11: Rotate PDF
   * Select specific pages or all, 90, 180, 270 degrees, verify in output
   */
  async rotate(pdfPath, outputPath, options = {}) {
    const {
      angle = 90,
      pages = 'all', // 'all' or "1, 3, 5" or per-page map { "1": 90, "2": 180 }
      pageRotations = null,
      password = ''
    } = options;

    const fileBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(fileBytes, {
      password: password || undefined,
      ignoreEncryption: true
    });
    const totalPages = pdfDoc.getPageCount();

    if (pageRotations && typeof pageRotations === 'object') {
      Object.keys(pageRotations).forEach(pStr => {
        const pIdx = parseInt(pStr) - 1;
        if (pIdx >= 0 && pIdx < totalPages) {
          const deg = parseInt(pageRotations[pStr]) || 0;
          const page = pdfDoc.getPage(pIdx);
          const curr = page.getRotation().angle;
          page.setRotation(degrees((curr + deg) % 360));
        }
      });
    } else if (pages === 'all') {
      const rot = parseInt(angle) || 90;
      for (let i = 0; i < totalPages; i++) {
        const page = pdfDoc.getPage(i);
        const curr = page.getRotation().angle;
        page.setRotation(degrees((curr + rot) % 360));
      }
    } else {
      const parts = String(pages).split(',').map(s => parseInt(s.trim()) - 1);
      const rot = parseInt(angle) || 90;
      parts.forEach(idx => {
        if (idx >= 0 && idx < totalPages) {
          const page = pdfDoc.getPage(idx);
          const curr = page.getRotation().angle;
          page.setRotation(degrees((curr + rot) % 360));
        }
      });
    }

    const modifiedBytes = await pdfDoc.save({ useObjectStreams: true });
    fs.writeFileSync(outputPath, modifiedBytes);

    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    return { outputPath, pageCount: verifyDoc.getPageCount() };
  }

  /**
   * TOOL 12: Page Numbers
   * Positions (Top/Bottom, Left/Center/Right), formats, fonts, skip cover page
   */
  async addPageNumbers(pdfPath, outputPath, options = {}) {
    const {
      position = 'bottom-center', // 'bottom-center', 'bottom-right', 'bottom-left', 'top-right', 'top-center', 'top-left'
      format = 'Page {n} of {total}', // '1, 2, 3', 'Page {n} of {total}', 'Page {n}'
      startNumber = 1,
      fontSize = 10,
      skipCover = true,
      color = { r: 0.2, g: 0.2, b: 0.2 },
      margin = 30
    } = options;

    const fileBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const totalPages = pdfDoc.getPageCount();

    const startIdx = skipCover ? 1 : 0;
    const effectiveTotal = skipCover ? totalPages - 1 : totalPages;

    for (let i = startIdx; i < totalPages; i++) {
      const page = pdfDoc.getPage(i);
      const { width, height } = page.getSize();
      const currentNum = parseInt(startNumber) + (i - startIdx);

      let numStr = format;
      if (format === '1, 2, 3' || format === 'numbers') {
        numStr = String(currentNum);
      } else {
        numStr = format
          .replace('{n}', currentNum)
          .replace('{total}', effectiveTotal);
      }

      const textWidth = font.widthOfTextAtSize(numStr, fontSize);
      const pad = parseFloat(margin) || 30;

      let x = (width - textWidth) / 2;
      let y = pad;

      if (position.includes('top')) {
        y = height - pad;
      }
      if (position.includes('right')) {
        x = width - textWidth - pad;
      } else if (position.includes('left')) {
        x = pad;
      }

      page.drawText(numStr, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(color.r ?? 0.2, color.g ?? 0.2, color.b ?? 0.2),
      });
    }

    const modifiedBytes = await pdfDoc.save({ useObjectStreams: true });
    fs.writeFileSync(outputPath, modifiedBytes);

    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    return { outputPath, pageCount: verifyDoc.getPageCount() };
  }

  /**
   * TOOL 13: Watermark
   * Text or Image, opacity, rotation, typography, position, preserves vector text
   */
  async addWatermark(pdfPath, outputPath, options = {}) {
    const {
      type = 'text', // 'text' | 'image'
      text = 'CONFIDENTIAL',
      fontSize = 48,
      opacity = 0.25,
      rotation = 45,
      color = { r: 0.8, g: 0.1, b: 0.1 },
      imageBuffer = null,
      imageType = 'png',
      position = 'center',
    } = options;

    const fileBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const totalPages = pdfDoc.getPageCount();

    let embeddedImg = null;
    if (type === 'image' && imageBuffer) {
      embeddedImg = imageType === 'jpg' || imageType === 'jpeg'
        ? await pdfDoc.embedJpg(imageBuffer)
        : await pdfDoc.embedPng(imageBuffer);
    }

    for (let i = 0; i < totalPages; i++) {
      const page = pdfDoc.getPage(i);
      const { width, height } = page.getSize();

      if (type === 'text') {
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        page.drawText(text, {
          x: (width - textWidth) / 2,
          y: height / 2,
          size: fontSize,
          font,
          color: rgb(color.r ?? 0.8, color.g ?? 0.1, color.b ?? 0.1),
          opacity: parseFloat(opacity) || 0.25,
          rotate: degrees(parseFloat(rotation) || 45),
        });
      } else if (embeddedImg) {
        const imgW = 200;
        const imgH = (embeddedImg.height / embeddedImg.width) * imgW;
        page.drawImage(embeddedImg, {
          x: (width - imgW) / 2,
          y: (height - imgH) / 2,
          width: imgW,
          height: imgH,
          opacity: parseFloat(opacity) || 0.25,
          rotate: degrees(parseFloat(rotation) || 0),
        });
      }
    }

    const modifiedBytes = await pdfDoc.save({ useObjectStreams: true });
    fs.writeFileSync(outputPath, modifiedBytes);

    const verifyDoc = await PDFDocument.load(fs.readFileSync(outputPath));
    return { outputPath, pageCount: verifyDoc.getPageCount() };
  }
}

module.exports = new PdfEditService();
