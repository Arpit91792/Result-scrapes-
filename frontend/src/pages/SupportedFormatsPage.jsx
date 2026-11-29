import React, { useState, useEffect } from 'react';
import {
  FileCheck, CheckCircle2, XCircle, Info, Sparkles, Terminal, Cpu
} from 'lucide-react';
import { getSupportedFormats } from '../services/fileConverterApi';

export default function SupportedFormatsPage() {
  const [matrix, setMatrix] = useState({});
  const [capabilities, setCapabilities] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSupportedFormats().then((res) => {
      setMatrix(res.data?.matrix || {});
      setCapabilities(res.data?.capabilities || {});
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const categories = [
    {
      title: 'Documents',
      formats: ['docx', 'doc', 'pdf', 'txt', 'rtf', 'odt', 'html'],
      engine: 'Mammoth, DOCX, PDF-lib, LibreOffice (optional)',
      note: 'Converts between standard word processor formats and PDFs.'
    },
    {
      title: 'Spreadsheets',
      formats: ['xlsx', 'xls', 'csv', 'ods', 'tsv'],
      engine: 'SheetJS (xlsx), ExcelJS, PDFKit',
      note: 'Preserves tables, cell values and sheets with custom sheet selection for CSV.'
    },
    {
      title: 'Images',
      formats: ['jpg', 'png', 'webp', 'avif', 'tiff', 'bmp', 'gif'],
      engine: 'Sharp High-Performance Engine',
      note: 'Supports resizing, compression, quality presets and image-to-PDF.'
    },
    {
      title: 'PDF Operations & OCR',
      formats: ['pdf'],
      engine: 'PDF-Lib, PDF.js, Tesseract.js OCR',
      note: 'Merge, split, compress, extract text, and OCR image-to-searchable document.'
    },
    {
      title: 'Audio Formats',
      formats: ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus'],
      engine: capabilities.ffmpeg ? 'FFmpeg Enabled' : 'FFmpeg Required',
      active: capabilities.ffmpeg,
      note: 'Converts audio with custom bitrate, channels and sample rates.'
    },
    {
      title: 'Video Formats',
      formats: ['mp4', 'webm', 'mkv', 'avi', 'mov', 'mpeg', '3gp'],
      engine: capabilities.ffmpeg ? 'FFmpeg Enabled' : 'FFmpeg Required',
      active: capabilities.ffmpeg,
      note: 'Video transcoding, resolution scaling and audio extraction.'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <FileCheck className="w-6 h-6 text-indigo-600" />
          Supported Formats & Conversion Engines
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Detailed breakdown of all dynamic conversion pairs and system engine statuses.
        </p>
      </div>

      {/* System Capabilities Pill Bar */}
      <div className="card p-4">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-600" /> Active Conversion Engines
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Sharp Image Processing', active: true },
            { label: 'Node PDF & Document Engine', active: true },
            { label: 'Tesseract OCR Engine', active: true },
            { label: 'FFmpeg Media Encoder', active: capabilities.ffmpeg, optional: true },
            { label: 'LibreOffice Headless', active: capabilities.libreoffice, optional: true }
          ].map((item, idx) => (
            <div key={idx} className="p-3 bg-gray-50 dark:bg-navy-800 rounded-lg flex items-center gap-2.5">
              {item.active ? (
                <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 leading-tight">
                  {item.label}
                </p>
                <p className="text-[10px] text-gray-400">
                  {item.active ? 'Ready & Supported' : (item.optional ? 'Optional' : 'Offline')}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat, idx) => (
          <div key={idx} className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">{cat.title}</h3>
              <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                cat.active === false ? 'bg-amber-100 text-amber-800' : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
              }`}>
                {cat.engine}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{cat.note}</p>

            {/* Matrix Formats */}
            <div className="pt-2 border-t border-gray-100 dark:border-navy-800">
              <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Available Format Pairs:
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {cat.formats.map((fmt) => {
                  const targets = matrix[fmt] || [];
                  if (targets.length === 0) return null;
                  return (
                    <div key={fmt} className="text-xs flex items-center gap-2">
                      <span className="font-mono uppercase font-bold text-indigo-600 dark:text-indigo-400 min-w-12">
                        .{fmt}
                      </span>
                      <span className="text-gray-400">&rarr;</span>
                      <span className="text-gray-600 dark:text-gray-300 font-mono">
                        {targets.map((t) => `.${t.toUpperCase()}`).join(', ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
