const mongoose = require('mongoose');

const pdfJobSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  tool: {
    type: String,
    required: true,
    enum: [
      'merge', 'split', 'remove-pages', 'extract-pages', 'organize', 'scan',
      'compress', 'repair', 'ocr',
      'jpg-to-pdf', 'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'html-to-pdf',
      'pdf-to-jpg', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel', 'pdf-to-pdfa',
      'rotate', 'page-numbers', 'watermark', 'crop', 'edit', 'forms',
      'unlock', 'protect', 'sign', 'redact', 'compare'
    ],
  },
  category: {
    type: String,
    enum: ['organize', 'optimize', 'convert-to-pdf', 'convert-from-pdf', 'edit', 'security'],
    required: true,
  },
  originalFileName: {
    type: String,
    required: true,
  },
  storedInputPaths: [{
    type: String,
  }],
  storedOutputPath: {
    type: String,
  },
  outputFileName: {
    type: String,
  },
  originalSize: {
    type: Number,
    default: 0,
  },
  convertedSize: {
    type: Number,
    default: 0,
  },
  pageCount: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending',
  },
  progress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  errorMessage: {
    type: String,
    default: null,
  },
  options: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  completedAt: {
    type: Date,
  },
}, {
  timestamps: true,
});

pdfJobSchema.index({ userId: 1, createdAt: -1 });
pdfJobSchema.index({ tool: 1 });
pdfJobSchema.index({ status: 1 });

module.exports = mongoose.model('PdfJob', pdfJobSchema);
