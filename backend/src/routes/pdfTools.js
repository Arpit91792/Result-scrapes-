const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { upload } = require('../middleware/pdfUploadValidation');
const controller = require('../controllers/pdfToolsController');

// STEP 3 & 4: Inspect and validate files
router.post('/inspect', authenticate, upload.array('files', 15), controller.inspectFiles.bind(controller));

// STEP 6-9: Tool execution endpoint (single or multi file)
router.post('/execute', authenticate, upload.array('files', 15), controller.executeTool.bind(controller));

// Job status & download
router.get('/status/:jobId', authenticate, controller.getStatus.bind(controller));
router.get('/download/:jobId', authenticate, controller.downloadOutput.bind(controller));

// History
router.get('/history', authenticate, controller.getHistory.bind(controller));

module.exports = router;
