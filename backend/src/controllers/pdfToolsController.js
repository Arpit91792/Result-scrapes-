const fs = require('fs');
const path = require('path');
const axios = require('axios');
const PdfJob = require('../models/PdfJob');
const logger = require('../utils/logger');

// ── Node.js fallback services (kept for when Python service is unavailable) ──
const organizeService = require('../services/pdfSuite/pdfOrganizeService');
const optimizeService = require('../services/pdfSuite/pdfOptimizeService');
const convertService = require('../services/pdfSuite/pdfConvertService');
const editService = require('../services/pdfSuite/pdfEditService');
const securityService = require('../services/pdfSuite/pdfSecurityService');
const { validateAndInspectFile } = require('../services/pdfSuite/pdfValidator');

const PYTHON_SERVICE = process.env.PYTHON_PDF_SERVICE || 'http://localhost:8000';

const getStorageOut = (ext = '.pdf') => {
  const dir = path.join(__dirname, '../../storage/pdf_outputs');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `pdf_out_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
};

// Extension mapping for each tool
const OUTPUT_EXT = {
  'merge': '.pdf', 'split': '.pdf', 'compress': '.pdf',
  'pdf-to-word': '.docx', 'pdf-to-powerpoint': '.pptx', 'pdf-to-excel': '.xlsx',
  'word-to-pdf': '.pdf', 'powerpoint-to-pdf': '.pdf', 'excel-to-pdf': '.pdf',
  'jpg-to-pdf': '.pdf', 'rotate': '.pdf', 'page-numbers': '.pdf',
  'watermark': '.pdf', 'protect': '.pdf', 'unlock': '.pdf', 'sign': '.pdf',
};

// ── Check if Python service is healthy ──
async function isPythonServiceAlive() {
  try {
    const res = await axios.get(`${PYTHON_SERVICE}/health`, { timeout: 2000 });
    return res.data && res.data.status === 'ok';
  } catch {
    return false;
  }
}

// ── Execute via Python microservice ──
async function executePython(tool, inputPaths, outputDir, options) {
  const response = await axios.post(`${PYTHON_SERVICE}/process`, {
    tool,
    inputPaths: inputPaths.map(p => path.resolve(p)),
    outputDir: path.resolve(outputDir),
    options,
  }, { timeout: 300000 }); // 5 min timeout

  return response.data;
}

// ── Execute via Node.js fallback services ──
async function executeNodeJs(tool, inputPaths, options) {
  let result;
  const outDir = path.join(__dirname, '../../storage/pdf_outputs');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  switch (tool) {
    case 'merge':
      result = await organizeService.merge(inputPaths, getStorageOut('.pdf'));
      break;
    case 'split':
      result = await organizeService.split(inputPaths[0], outDir, options);
      break;
    case 'compress':
      result = await optimizeService.compress(inputPaths[0], getStorageOut('.pdf'), options.level || 'recommended');
      break;
    case 'pdf-to-word':
      result = await convertService.pdfToWord(inputPaths[0], getStorageOut('.docx'), options);
      break;
    case 'pdf-to-powerpoint':
      result = await convertService.pdfToPowerpoint(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    case 'pdf-to-excel':
      result = await convertService.pdfToExcel(inputPaths[0], getStorageOut('.xlsx'), options);
      break;
    case 'word-to-pdf':
      result = await convertService.wordToPdf(inputPaths[0], getStorageOut('.pdf'));
      break;
    case 'powerpoint-to-pdf':
      result = await convertService.pptxToPdf(inputPaths[0], getStorageOut('.pdf'));
      break;
    case 'excel-to-pdf':
      result = await convertService.excelToPdf(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    case 'jpg-to-pdf':
      result = await convertService.imagesToPdf(inputPaths, getStorageOut('.pdf'), options);
      break;
    case 'rotate':
      result = await editService.rotate(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    case 'page-numbers':
      result = await editService.addPageNumbers(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    case 'watermark':
      result = await editService.addWatermark(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    case 'protect':
      result = await securityService.protect(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    case 'unlock':
      result = await securityService.unlock(inputPaths[0], getStorageOut('.pdf'), options.password);
      break;
    case 'sign':
      result = await securityService.sign(inputPaths[0], getStorageOut('.pdf'), options);
      break;
    default:
      throw new Error(`Unsupported tool: ${tool}`);
  }
  return result;
}


class PdfToolsController {
  /**
   * STEP 3 & STEP 4: Validate uploaded files before processing
   */
  async inspectFiles(req, res) {
    try {
      const files = req.files || (req.file ? [req.file] : []);
      if (files.length === 0) {
        return res.status(400).json({ error: 'No files provided for inspection.' });
      }

      const inspected = [];
      for (const f of files) {
        const info = await validateAndInspectFile(f.path, f.originalname);
        inspected.push({
          tempPath: f.path,
          filename: f.originalname,
          size: f.size,
          ...info,
        });
      }

      res.json({ success: true, files: inspected });
    } catch (err) {
      logger.error('File inspection error:', err);
      res.status(500).json({ error: err.message || 'Inspection failed.' });
    }
  }

  /**
   * STEP 6-9: Execute requested tool
   * Tries Python microservice first, falls back to Node.js
   */
  async executeTool(req, res) {
    try {
      const { tool, category, options: rawOptions } = req.body;
      const options = rawOptions
        ? typeof rawOptions === 'string' ? JSON.parse(rawOptions) : rawOptions
        : {};
      const files = req.files || (req.file ? [req.file] : []);

      if (files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded.' });
      }

      // Pre-flight validation
      for (const f of files) {
        const check = await validateAndInspectFile(f.path, f.originalname);
        if (!check.structureValid && !check.isEncrypted && tool !== 'repair') {
          return res.status(400).json({
            error: `File "${f.originalname}" is corrupted or has an invalid structure.`,
          });
        }
      }

      const inputPaths = files.map(f => f.path);
      const originalFileName = files[0]?.originalname || 'document.pdf';
      const originalSize = files.reduce((acc, f) => acc + (f.size || 0), 0);
      const outDir = path.join(__dirname, '../../storage/pdf_outputs');

      // Create job record
      const job = await PdfJob.create({
        userId: req.user._id,
        tool,
        category: category || 'organize',
        originalFileName,
        storedInputPaths: inputPaths,
        originalSize,
        status: 'processing',
        options,
      });

      let result;
      let usedPython = false;
      const outExt = OUTPUT_EXT[tool] || '.pdf';

      // ── Try Python microservice first ──
      const pyAlive = await isPythonServiceAlive();
      if (pyAlive) {
        try {
          result = await executePython(tool, inputPaths, outDir, options);
          usedPython = true;
          logger.info(`[${tool}] Processed via Python microservice`);
        } catch (pyErr) {
          logger.warn(`Python service failed for ${tool}: ${pyErr.response?.data?.detail || pyErr.message}`);
          // Fall through to Node.js
        }
      }

      // ── Fallback to Node.js ──
      if (!usedPython) {
        try {
          result = await executeNodeJs(tool, inputPaths, options);
          logger.info(`[${tool}] Processed via Node.js fallback`);
        } catch (nodeErr) {
          throw nodeErr;
        }
      }

      // Determine output path
      const outPath = result.outputPath;
      if (!outPath || !fs.existsSync(outPath)) {
        throw new Error('Generated output file could not be found.');
      }
      const stats = fs.statSync(outPath);
      if (stats.size === 0) {
        throw new Error('Generated output file is empty (0 bytes).');
      }

      // Update job
      job.status = 'completed';
      job.progress = 100;
      job.storedOutputPath = outPath;
      job.outputFileName = result.outputFileName
        || `${path.basename(originalFileName, path.extname(originalFileName))}_${tool}${outExt}`;
      job.convertedSize = stats.size;
      job.pageCount = result.pageCount || 1;
      await job.save();

      res.json({
        success: true,
        jobId: job._id,
        outputFileName: job.outputFileName,
        convertedSize: job.convertedSize,
        pageCount: job.pageCount,
        details: result,
        engine: usedPython ? 'python' : 'nodejs',
      });
    } catch (err) {
      logger.error('PDF Tool execution failed:', err);
      res.status(500).json({ error: err.message || 'Operation failed.' });
    }
  }

  // Get Job Details
  async getStatus(req, res) {
    try {
      const job = await PdfJob.findOne({ _id: req.params.jobId, userId: req.user._id });
      if (!job) return res.status(404).json({ error: 'Job not found' });
      res.json(job);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  // STEP 11: Download converted output
  async downloadOutput(req, res) {
    try {
      const job = await PdfJob.findOne({ _id: req.params.jobId, userId: req.user._id });
      if (!job) return res.status(404).json({ error: 'Job not found' });

      if (job.status !== 'completed' || !job.storedOutputPath || !fs.existsSync(job.storedOutputPath)) {
        return res.status(400).json({ error: 'Output file is missing or still processing.' });
      }

      res.download(job.storedOutputPath, job.outputFileName || path.basename(job.storedOutputPath));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  // Get User's PDF Job History
  async getHistory(req, res) {
    try {
      const jobs = await PdfJob.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(40);
      res.json(jobs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
}

module.exports = new PdfToolsController();
