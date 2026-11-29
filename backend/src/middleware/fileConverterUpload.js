const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOADS_DIR = path.join(__dirname, '../../storage/uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(file.originalname).toLowerCase();
    cb(null, `upload-${uniqueSuffix}${safeExt}`);
  }
});

const ALLOWED_EXTS = new Set([
  // Documents
  '.doc', '.docx', '.pdf', '.txt', '.rtf', '.odt', '.html', '.epub',
  // Spreadsheets
  '.xls', '.xlsx', '.csv', '.ods', '.tsv',
  // Presentations
  '.ppt', '.pptx', '.odp',
  // Images
  '.jpg', '.jpeg', '.png', '.webp', '.avif', '.bmp', '.tiff', '.gif',
  // Audio
  '.mp3', '.wav', '.aac', '.m4a', '.ogg', '.flac', '.wma', '.opus',
  // Video
  '.mp4', '.mov', '.mkv', '.avi', '.webm', '.mpeg', '.3gp'
]);

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_EXTS.has(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`File format ${ext} is not supported or permitted for upload.`), false);
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB max
    files: 20
  }
});

module.exports = {
  upload,
  UPLOADS_DIR
};
