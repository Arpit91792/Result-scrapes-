const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

let capabilities = {
  libreoffice: false,
  libreofficePath: null,
  pandoc: false,
  pandocPath: null,
  ffmpeg: false,
  ffmpegPath: null,
  tesseract: true, // Native via tesseract.js
  sharp: true,     // Native via sharp
  nodePdfs: true,  // pdf-lib, pdfkit, pdfjs-dist
  nodeDocs: true,  // mammoth, docx
  nodeSheets: true // xlsx, exceljs
};

function detectBinaries() {
  // Check LibreOffice
  const loCandidates = [
    'soffice',
    'libreoffice',
    'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
    '/usr/bin/libreoffice',
    '/usr/bin/soffice'
  ];

  for (const candidate of loCandidates) {
    try {
      if (path.isAbsolute(candidate)) {
        if (fs.existsSync(candidate)) {
          capabilities.libreoffice = true;
          capabilities.libreofficePath = candidate;
          break;
        }
      }
    } catch (_) {}
  }

  // Check Pandoc
  const pandocCandidates = [
    'pandoc',
    'C:\\Program Files\\Pandoc\\pandoc.exe',
    'C:\\Users\\' + (process.env.USERNAME || '') + '\\AppData\\Local\\Pandoc\\pandoc.exe',
    '/usr/bin/pandoc'
  ];

  for (const candidate of pandocCandidates) {
    try {
      if (path.isAbsolute(candidate)) {
        if (fs.existsSync(candidate)) {
          capabilities.pandoc = true;
          capabilities.pandocPath = candidate;
          break;
        }
      }
    } catch (_) {}
  }

  // Check FFmpeg
  const ffmpegCandidates = [
    'ffmpeg',
    'C:\\ffmpeg\\bin\\ffmpeg.exe',
    'C:\\tools\\ffmpeg\\bin\\ffmpeg.exe',
    '/usr/bin/ffmpeg'
  ];

  for (const candidate of ffmpegCandidates) {
    try {
      if (path.isAbsolute(candidate)) {
        if (fs.existsSync(candidate)) {
          capabilities.ffmpeg = true;
          capabilities.ffmpegPath = candidate;
          break;
        }
      }
    } catch (_) {}
  }
}

detectBinaries();

// Helper to run safe command execution without shell injection
function runSafeExec(cmd, args, timeout = 60000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout }, (error, stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || error.message));
      }
      resolve({ stdout, stderr });
    });
  });
}

module.exports = {
  capabilities,
  detectBinaries,
  runSafeExec
};
