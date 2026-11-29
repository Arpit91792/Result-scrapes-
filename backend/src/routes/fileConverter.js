const express = require('express');
const router = express.Router();

const { authenticate } = require('../middleware/auth');
const { upload } = require('../middleware/fileConverterUpload');
const controller = require('../controllers/fileConverterController');

// ── Supported Formats ──
router.get('/supported-formats', authenticate, controller.getSupportedFormats.bind(controller));

// ── Single File Conversion ──
router.post('/convert', authenticate, upload.single('file'), controller.convertFile.bind(controller));

// ── Batch Conversion ──
router.post('/batch', authenticate, upload.array('files', 20), controller.batchConvert.bind(controller));

// ── Job Status & Download ──
router.get('/status/:jobId', authenticate, controller.getStatus.bind(controller));
router.get('/download/:jobId', authenticate, controller.downloadFile.bind(controller));
router.get('/batch-download/:batchId', authenticate, controller.downloadBatchZip.bind(controller));

// ── Conversion History & Stats ──
router.get('/history', authenticate, controller.getHistory.bind(controller));
router.delete('/history/:id', authenticate, controller.deleteHistory.bind(controller));

// ── PDF Tools ──
router.post('/pdf/merge', authenticate, upload.array('files', 10), controller.mergePdfs.bind(controller));
router.post('/pdf/split', authenticate, upload.single('file'), controller.splitPdf.bind(controller));
router.post('/pdf/compress', authenticate, upload.single('file'), controller.compressPdf.bind(controller));

module.exports = router;
