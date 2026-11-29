const mongoose = require('mongoose');

const fileConversionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  originalFileName: {
    type: String,
    required: true,
    trim: true,
  },
  storedInputPath: {
    type: String,
  },
  storedOutputPath: {
    type: String,
  },
  outputFileName: {
    type: String,
  },
  sourceFormat: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  targetFormat: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  category: {
    type: String,
    enum: ['document', 'spreadsheet', 'presentation', 'image', 'audio', 'video', 'pdf', 'ocr'],
    default: 'document',
  },
  originalSize: {
    type: Number,
    default: 0,
  },
  convertedSize: {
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
  batchId: {
    type: String,
    default: null,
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

fileConversionSchema.index({ userId: 1, createdAt: -1 });
fileConversionSchema.index({ batchId: 1 });
fileConversionSchema.index({ status: 1 });

module.exports = mongoose.model('FileConversion', fileConversionSchema);
