const { capabilities } = require('./systemDetector');

const FORMAT_CATEGORIES = {
  document: ['doc', 'docx', 'pdf', 'odt', 'rtf', 'txt', 'html', 'epub'],
  spreadsheet: ['xls', 'xlsx', 'csv', 'ods'],
  presentation: ['ppt', 'pptx', 'odp'],
  image: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'bmp', 'tiff', 'gif'],
  audio: ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'wma', 'opus'],
  video: ['mp4', 'mov', 'mkv', 'avi', 'webm', 'mpeg', '3gp'],
  pdf: ['pdf'],
  ocr: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'pdf']
};

/**
 * EXACT Conversion Matrix requested:
 * DOC / DOCX   -> PDF, TXT, HTML, RTF, ODT
 * PDF          -> DOCX, TXT, JPG, PNG
 * ODT          -> DOCX, PDF, TXT
 * RTF          -> DOCX, PDF, TXT
 * TXT          -> PDF, DOCX, HTML
 * HTML         -> PDF, DOCX, TXT
 * EPUB         -> PDF, TXT
 * XLS / XLSX   -> PDF, CSV, ODS
 * CSV          -> XLSX, PDF, TXT
 * PPT / PPTX   -> PDF, JPG, PNG
 * ODP          -> PPTX, PDF
 */
function getSupportedMatrix() {
  const hasFFmpeg = Boolean(capabilities.ffmpeg);

  return {
    // ── Documents ──
    doc: ['pdf', 'txt', 'html', 'rtf', 'odt'],
    docx: ['pdf', 'txt', 'html', 'rtf', 'odt'],
    pdf: ['docx', 'txt', 'jpg', 'png'],
    odt: ['docx', 'pdf', 'txt'],
    rtf: ['docx', 'pdf', 'txt'],
    txt: ['pdf', 'docx', 'html'],
    html: ['pdf', 'docx', 'txt'],
    epub: ['pdf', 'txt'],

    // ── Spreadsheets ──
    xls: ['pdf', 'csv', 'ods'],
    xlsx: ['pdf', 'csv', 'ods'],
    csv: ['xlsx', 'pdf', 'txt'],

    // ── Presentations ──
    ppt: ['pdf', 'jpg', 'png'],
    pptx: ['pdf', 'jpg', 'png'],
    odp: ['pptx', 'pdf'],

    // ── Images ──
    jpg: ['png', 'webp', 'avif', 'tiff', 'pdf', 'txt'],
    jpeg: ['png', 'webp', 'avif', 'tiff', 'pdf', 'txt'],
    png: ['jpg', 'webp', 'avif', 'tiff', 'bmp', 'pdf', 'txt'],
    webp: ['jpg', 'png', 'avif', 'tiff', 'pdf'],
    avif: ['jpg', 'png', 'webp'],
    tiff: ['jpg', 'png', 'webp', 'pdf'],
    bmp: ['png', 'jpg', 'webp', 'pdf'],
    gif: ['png', 'webp'],

    // ── Audio (if FFmpeg present) ──
    mp3: hasFFmpeg ? ['wav', 'aac', 'm4a', 'ogg', 'flac', 'opus'] : [],
    wav: hasFFmpeg ? ['mp3', 'aac', 'ogg', 'flac'] : [],

    // ── Video (if FFmpeg present) ──
    mp4: hasFFmpeg ? ['webm', 'avi', 'mkv', 'mov', 'mp3', 'wav'] : [],
    webm: hasFFmpeg ? ['mp4', 'avi', 'mp3'] : []
  };
}

function getFormatCategory(ext) {
  ext = (ext || '').toLowerCase().replace(/^\./, '');
  for (const [category, extensions] of Object.entries(FORMAT_CATEGORIES)) {
    if (extensions.includes(ext)) {
      return category;
    }
  }
  return 'document';
}

module.exports = {
  FORMAT_CATEGORIES,
  getSupportedMatrix,
  getFormatCategory
};
