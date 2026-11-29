import React, { useState, useEffect } from 'react';
import {
  Sparkles, Scissors, Crop, ArrowRight, Upload, Download,
  RefreshCw, Trash2, FileText, Merge, Minimize2, ShieldAlert
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getSupportedFormats, convertSingleFile, getJobStatus,
  getDownloadUrl, downloadConvertedBlob, mergePdfs, splitPdf, compressPdf
} from '../services/fileConverterApi';

export default function FileConverterPage() {
  const [activeTab, setActiveTab] = useState('convert'); // 'convert' | 'pdfTools' | 'imageTools'

  // Format Matrix & Capabilities
  const [matrix, setMatrix] = useState({});

  // ── Tab 1: Single Convert State ──
  const [sourceFormat, setSourceFormat] = useState('docx');
  const [targetFormat, setTargetFormat] = useState('pdf');
  const [singleFile, setSingleFile] = useState(null);
  const [singleConverting, setSingleConverting] = useState(false);
  const [singleJobId, setSingleJobId] = useState(null);
  const [singleJobStatus, setSingleJobStatus] = useState(null);
  const [singleError, setSingleError] = useState(null);

  // ── Tab 2: PDF Tools State ──
  const [pdfToolMode, setPdfToolMode] = useState('merge'); // 'merge' | 'split' | 'compress'
  const [pdfFiles, setPdfFiles] = useState([]);
  const [pageRanges, setPageRanges] = useState('');
  const [pdfProcessing, setPdfProcessing] = useState(false);
  const [pdfResultJobId, setPdfResultJobId] = useState(null);

  // ── Tab 3: Image Tools State (Resize & Compress) ──
  const [imageFile, setImageFile] = useState(null);
  const [imageTargetFmt, setImageTargetFmt] = useState('jpg');
  const [imgWidth, setImgWidth] = useState('');
  const [imgHeight, setImgHeight] = useState('');
  const [imgQuality, setImgQuality] = useState('85');
  const [imageProcessing, setImageProcessing] = useState(false);
  const [imageJobId, setImageJobId] = useState(null);
  const [imageJobStatus, setImageJobStatus] = useState(null);

  useEffect(() => {
    getSupportedFormats().then((res) => {
      setMatrix(res.data?.matrix || {});
    }).catch(() => {});
  }, []);

  // ── Single File Handlers ──
  const availableSources = Object.keys(matrix);
  const availableTargets = matrix[sourceFormat] || [];

  useEffect(() => {
    if (availableTargets.length > 0 && !availableTargets.includes(targetFormat)) {
      setTargetFormat(availableTargets[0]);
    }
  }, [sourceFormat, availableTargets]);

  const handleSingleFileSelect = (file) => {
    const ext = file.name.split('.').pop().toLowerCase();
    const normalizedExt = ext === 'jpeg' ? 'jpg' : ext;
    if (matrix[normalizedExt]) {
      setSourceFormat(normalizedExt);
      setSingleFile(file);
      setSingleJobStatus(null);
      setSingleError(null);
      toast.success(`Selected file: ${file.name}`);
    } else {
      toast.error(`Extension .${ext} is not supported.`);
    }
  };

  const handleSingleConvert = async () => {
    if (!singleFile) {
      toast.error('Please choose a file to convert.');
      return;
    }
    setSingleConverting(true);
    setSingleJobStatus('pending');
    setSingleError(null);

    const formData = new FormData();
    formData.append('file', singleFile);
    formData.append('targetFormat', targetFormat);

    try {
      const res = await convertSingleFile(formData);
      if (res.data?.jobId) {
        setSingleJobId(res.data.jobId);
        pollJobStatus(res.data.jobId, (status, err) => {
          setSingleJobStatus(status);
          setSingleConverting(false);
          if (err) setSingleError(err);
        });
      }
    } catch (err) {
      setSingleConverting(false);
      setSingleJobStatus('failed');
      setSingleError(err.response?.data?.error || err.message);
    }
  };

  // ── PDF Tools Handlers ──
  const handlePdfAction = async () => {
    if (pdfToolMode === 'merge') {
      if (pdfFiles.length < 2) {
        toast.error('Please select at least 2 PDF files to merge.');
        return;
      }
      setPdfProcessing(true);
      const fd = new FormData();
      pdfFiles.forEach(f => fd.append('files', f));
      try {
        const res = await mergePdfs(fd);
        setPdfResultJobId(res.data.jobId);
        toast.success('PDFs merged successfully!');
      } catch (err) {
        toast.error(err.response?.data?.error || 'PDF merge failed');
      } finally {
        setPdfProcessing(false);
      }
    } else if (pdfToolMode === 'split') {
      if (pdfFiles.length === 0) {
        toast.error('Please select a PDF file to split.');
        return;
      }
      setPdfProcessing(true);
      const fd = new FormData();
      fd.append('file', pdfFiles[0]);
      if (pageRanges) fd.append('pageRanges', pageRanges);
      try {
        const res = await splitPdf(fd);
        setPdfResultJobId(res.data.jobId);
        toast.success('PDF split completed!');
      } catch (err) {
        toast.error(err.response?.data?.error || 'PDF split failed');
      } finally {
        setPdfProcessing(false);
      }
    } else if (pdfToolMode === 'compress') {
      if (pdfFiles.length === 0) {
        toast.error('Please select a PDF file to compress.');
        return;
      }
      setPdfProcessing(true);
      const fd = new FormData();
      fd.append('file', pdfFiles[0]);
      try {
        const res = await compressPdf(fd);
        setPdfResultJobId(res.data.jobId);
        toast.success('PDF compressed successfully!');
      } catch (err) {
        toast.error(err.response?.data?.error || 'PDF compression failed');
      } finally {
        setPdfProcessing(false);
      }
    }
  };

  // ── Image Resize & Compress ──
  const handleImageAction = async () => {
    if (!imageFile) {
      toast.error('Please upload an image.');
      return;
    }
    setImageProcessing(true);
    setImageJobStatus('pending');

    const fd = new FormData();
    fd.append('file', imageFile);
    fd.append('targetFormat', imageTargetFmt);
    fd.append('options', JSON.stringify({
      width: imgWidth ? parseInt(imgWidth) : null,
      height: imgHeight ? parseInt(imgHeight) : null,
      quality: parseInt(imgQuality) || 85
    }));

    try {
      const res = await convertSingleFile(fd);
      setImageJobId(res.data.jobId);
      pollJobStatus(res.data.jobId, (status) => {
        setImageJobStatus(status);
        setImageProcessing(false);
      });
    } catch (err) {
      setImageProcessing(false);
      setImageJobStatus('failed');
      toast.error(err.response?.data?.error || 'Image processing failed');
    }
  };

  const pollJobStatus = (id, cb) => {
    let retries = 0;
    const interval = setInterval(async () => {
      try {
        const res = await getJobStatus(id);
        const st = res.data?.status;
        if (st === 'completed') {
          clearInterval(interval);
          cb('completed', null);
        } else if (st === 'failed') {
          clearInterval(interval);
          cb('failed', res.data?.errorMessage || 'Conversion failed');
        }
        retries++;
        if (retries > 60) {
          clearInterval(interval);
          cb('failed', 'Conversion timed out');
        }
      } catch (e) {
        clearInterval(interval);
        cb('failed', e.message);
      }
    }, 1500);
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-600" />
            File Converter & Tools
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Convert documents and spreadsheets, split and merge PDFs, and resize or compress images.
          </p>
        </div>
      </div>

      {/* ── 3 Main Navigation Tabs ── */}
      <div className="flex border-b border-gray-200 dark:border-navy-700 overflow-x-auto gap-2">
        {[
          { id: 'convert', label: 'Convert File', icon: Sparkles },
          { id: 'pdfTools', label: 'PDF Split & Merge', icon: Scissors },
          { id: 'imageTools', label: 'Image Resize & Compress', icon: Crop },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB 1: FILE CONVERT ── */}
      {activeTab === 'convert' && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" /> Choose Formats
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-center">
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  1. Source Format
                </label>
                <select
                  value={sourceFormat}
                  onChange={(e) => setSourceFormat(e.target.value)}
                  disabled={singleConverting}
                  className="w-full bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-2 text-sm uppercase font-mono text-gray-800 dark:text-gray-200 outline-none"
                >
                  {availableSources.map((ext) => (
                    <option key={ext} value={ext}>.{ext}</option>
                  ))}
                </select>
              </div>

              <div className="hidden lg:flex justify-center pt-5">
                <div className="p-2 bg-indigo-50 dark:bg-navy-800 text-indigo-600 rounded-full">
                  <ArrowRight className="w-5 h-5" />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  2. Target Format
                </label>
                <select
                  value={targetFormat}
                  onChange={(e) => setTargetFormat(e.target.value)}
                  disabled={singleConverting || availableTargets.length === 0}
                  className="w-full bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-2 text-sm uppercase font-mono text-gray-800 dark:text-gray-200 outline-none"
                >
                  {availableTargets.map((ext) => (
                    <option key={ext} value={ext}>.{ext}</option>
                  ))}
                </select>
              </div>
            </div>

            {sourceFormat === 'pdf' && targetFormat === 'docx' && (
              <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-lg flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Note:</strong> PDF to DOCX preserves editable paragraphs, headings, and text. Floating columns or image tables may not be 100% identical.
                </span>
              </div>
            )}
          </div>

          {/* Upload Area */}
          <div className="card p-8 border-2 border-dashed border-gray-300 dark:border-navy-700 text-center flex flex-col items-center justify-center">
            <input
              id="singleFileInput"
              type="file"
              className="hidden"
              onChange={(e) => e.target.files && handleSingleFileSelect(e.target.files[0])}
              disabled={singleConverting}
            />

            {!singleFile ? (
              <div
                onClick={() => document.getElementById('singleFileInput')?.click()}
                className="cursor-pointer flex flex-col items-center"
              >
                <div className="p-4 bg-indigo-50 dark:bg-navy-800 text-indigo-600 rounded-full mb-3">
                  <Upload className="w-8 h-8" />
                </div>
                <p className="text-base font-semibold text-gray-800 dark:text-gray-200">
                  Click to browse or drop file here
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Supports DOCX, PDF, XLSX, CSV, JPG, PNG, MP3, MP4 & more
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center w-full">
                <FileText className="w-10 h-10 text-indigo-600 mb-2" />
                <p className="font-semibold text-gray-800 dark:text-gray-200 text-sm">{singleFile.name}</p>
                <p className="text-xs text-gray-400">
                  {(singleFile.size / (1024 * 1024)).toFixed(2)} MB &bull; .{sourceFormat.toUpperCase()} &rarr; .{targetFormat.toUpperCase()}
                </p>

                <div className="mt-5 flex items-center gap-3">
                  {!singleJobStatus || singleJobStatus === 'failed' ? (
                    <>
                      <button
                        onClick={handleSingleConvert}
                        disabled={singleConverting}
                        className="btn-primary text-sm px-6 py-2 flex items-center gap-2"
                      >
                        {singleConverting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Convert to .{targetFormat.toUpperCase()}
                      </button>
                      <button
                        onClick={() => { setSingleFile(null); setSingleJobStatus(null); }}
                        className="btn-secondary text-sm px-4 py-2 text-gray-500 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" /> Remove
                      </button>
                    </>
                  ) : singleJobStatus === 'completed' ? (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => downloadConvertedBlob(singleJobId, `${singleFile?.name ? singleFile.name.replace(/\.[^/.]+$/, '') : 'converted'}.${targetFormat}`)}
                        className="btn-success text-sm px-6 py-2 flex items-center gap-2 shadow-sm"
                      >
                        <Download className="w-4 h-4" /> Download File
                      </button>
                      <button
                        onClick={() => { setSingleFile(null); setSingleJobStatus(null); }}
                        className="btn-secondary text-sm px-4 py-2"
                      >
                        Convert Another
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-indigo-600 text-sm font-medium">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Converting...
                    </div>
                  )}
                </div>

                {singleError && (
                  <p className="text-xs text-red-500 mt-3 font-medium">{singleError}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 2: PDF TOOLS (MERGE & SPLIT) ── */}
      {activeTab === 'pdfTools' && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
              <Scissors className="w-4 h-4 text-indigo-600" /> PDF Operations
            </h2>

            {/* Mode Selector */}
            <div className="flex gap-2 mb-4">
              {[
                { id: 'merge', label: 'Merge PDFs', icon: Merge },
                { id: 'split', label: 'Split PDF Pages', icon: Scissors },
                { id: 'compress', label: 'Compress PDF', icon: Minimize2 },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => { setPdfToolMode(m.id); setPdfFiles([]); setPdfResultJobId(null); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                    pdfToolMode === m.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-100 dark:bg-navy-800 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              ))}
            </div>

            {/* Split Page Range Input */}
            {pdfToolMode === 'split' && (
              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Page Ranges (Optional, e.g. "1-3, 5". Leave empty to split every page):
                </label>
                <input
                  type="text"
                  placeholder="1-3, 5"
                  value={pageRanges}
                  onChange={(e) => setPageRanges(e.target.value)}
                  className="w-full max-w-sm bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs text-gray-800 dark:text-gray-200 outline-none"
                />
              </div>
            )}

            {/* File Input */}
            <div className="border-2 border-dashed border-gray-300 dark:border-navy-700 p-6 rounded-xl text-center">
              <input
                id="pdfToolInput"
                type="file"
                accept=".pdf"
                multiple={pdfToolMode === 'merge'}
                className="hidden"
                onChange={(e) => e.target.files && setPdfFiles(Array.from(e.target.files))}
              />
              <button
                onClick={() => document.getElementById('pdfToolInput')?.click()}
                className="btn-secondary text-xs px-4 py-2 inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Choose {pdfToolMode === 'merge' ? 'PDFs' : 'PDF'}
              </button>
              {pdfFiles.length > 0 && (
                <div className="mt-3 text-xs text-gray-600 dark:text-gray-300 space-y-1">
                  {pdfFiles.map((f, i) => (
                    <div key={i}>{f.name} ({(f.size / 1024).toFixed(1)} KB)</div>
                  ))}
                </div>
              )}
            </div>

            {/* Action & Result */}
            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={handlePdfAction}
                disabled={pdfProcessing || pdfFiles.length === 0}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-2"
              >
                {pdfProcessing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                Execute {pdfToolMode.toUpperCase()}
              </button>

              {pdfResultJobId && (
                <button
                  onClick={() => downloadConvertedBlob(pdfResultJobId, `pdf_${pdfToolMode}_result.pdf`)}
                  className="btn-primary text-xs py-2 px-4 bg-green-600 hover:bg-green-700 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Result
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: IMAGE RESIZE & COMPRESS ── */}
      {activeTab === 'imageTools' && (
        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">
              <Crop className="w-4 h-4 text-indigo-600" /> Image Resize, Format & Compression
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Target Format</label>
                <select
                  value={imageTargetFmt}
                  onChange={(e) => setImageTargetFmt(e.target.value)}
                  className="w-full bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs uppercase font-mono text-gray-800 dark:text-gray-200 outline-none"
                >
                  {['jpg', 'png', 'webp', 'avif', 'tiff', 'pdf'].map(f => (
                    <option key={f} value={f}>.{f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Max Width (px)</label>
                <input
                  type="number"
                  placeholder="e.g. 1920 (Auto)"
                  value={imgWidth}
                  onChange={(e) => setImgWidth(e.target.value)}
                  className="w-full bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs text-gray-800 dark:text-gray-200 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Max Height (px)</label>
                <input
                  type="number"
                  placeholder="e.g. 1080 (Auto)"
                  value={imgHeight}
                  onChange={(e) => setImgHeight(e.target.value)}
                  className="w-full bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs text-gray-800 dark:text-gray-200 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Quality: {imgQuality}%</label>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={imgQuality}
                  onChange={(e) => setImgQuality(e.target.value)}
                  className="w-full mt-2 accent-indigo-600"
                />
              </div>
            </div>

            {/* Upload image */}
            <div className="border-2 border-dashed border-gray-300 dark:border-navy-700 p-6 rounded-xl text-center">
              <input
                id="imageFileInput"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files && setImageFile(e.target.files[0])}
              />
              <button
                onClick={() => document.getElementById('imageFileInput')?.click()}
                className="btn-secondary text-xs px-4 py-2 inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Select Image
              </button>
              {imageFile && (
                <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
                  {imageFile.name} ({(imageFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>

            {/* Action */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleImageAction}
                disabled={imageProcessing || !imageFile}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-2"
              >
                {imageProcessing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                Process & Resize Image
              </button>

              {imageJobStatus === 'completed' && (
                <button
                  onClick={() => downloadConvertedBlob(imageJobId, `resized_image.${imageTargetFmt}`)}
                  className="btn-primary text-xs py-2 px-4 bg-green-600 hover:bg-green-700 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Result
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
