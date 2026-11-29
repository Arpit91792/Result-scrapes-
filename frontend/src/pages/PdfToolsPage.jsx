import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Merge, Scissors, Minimize2, FileText, Presentation, FileSpreadsheet,
  RotateCw, Hash, Stamp, Lock, Unlock, PenTool, Scan, CheckCircle2,
  ArrowRight, Download, Upload, X, RefreshCw, AlertTriangle, ArrowUpDown,
  MoveUp, MoveDown, Trash2, Eye, ShieldAlert, Sparkles, Plus, FileCheck
} from 'lucide-react';
import toast from 'react-hot-toast';
import { executePdfTool, downloadPdfBlob, inspectPdfFiles } from '../services/pdfToolsApi';

const PDF_TOOLS = [
  // TOOL 1
  {
    id: 'merge',
    name: 'Merge PDF',
    category: 'organize',
    desc: 'Combine PDFs in the order you want with the easiest PDF merger available.',
    icon: Merge,
    bgClass: 'bg-red-500',
    multiple: true,
    accept: '.pdf',
  },
  // TOOL 2
  {
    id: 'split',
    name: 'Split PDF',
    category: 'organize',
    desc: 'Separate one page or a whole set for easy conversion into independent PDF files.',
    icon: Scissors,
    bgClass: 'bg-red-500',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 3
  {
    id: 'compress',
    name: 'Compress PDF',
    category: 'optimize',
    desc: 'Reduce file size while optimizing for maximal PDF quality.',
    icon: Minimize2,
    bgClass: 'bg-emerald-500',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 4
  {
    id: 'pdf-to-word',
    name: 'PDF to Word',
    category: 'convert-from-pdf',
    desc: 'Easily convert your PDF files into easy to edit DOC and DOCX documents.',
    icon: FileText,
    bgClass: 'bg-blue-600',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 5
  {
    id: 'pdf-to-powerpoint',
    name: 'PDF to PowerPoint',
    category: 'convert-from-pdf',
    desc: 'Turn your PDF files into easy to edit PPT and PPTX slideshows.',
    icon: Presentation,
    bgClass: 'bg-orange-500',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 6
  {
    id: 'pdf-to-excel',
    name: 'PDF to Excel',
    category: 'convert-from-pdf',
    desc: 'Pull data straight from PDFs into Excel spreadsheets in a few short seconds.',
    icon: FileSpreadsheet,
    bgClass: 'bg-emerald-600',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 7
  {
    id: 'word-to-pdf',
    name: 'Word to PDF',
    category: 'convert-to-pdf',
    desc: 'Make DOC and DOCX files easy to read by converting them to PDF.',
    icon: FileText,
    bgClass: 'bg-blue-500',
    multiple: false,
    accept: '.doc,.docx,.txt',
  },
  // TOOL 8
  {
    id: 'powerpoint-to-pdf',
    name: 'PowerPoint to PDF',
    category: 'convert-to-pdf',
    desc: 'Make PPT and PPTX slideshows easy to view by converting them to PDF.',
    icon: Presentation,
    bgClass: 'bg-orange-600',
    multiple: false,
    accept: '.ppt,.pptx',
  },
  // TOOL 9
  {
    id: 'excel-to-pdf',
    name: 'Excel to PDF',
    category: 'convert-to-pdf',
    desc: 'Make EXCEL spreadsheets easy to read by converting them to PDF.',
    icon: FileSpreadsheet,
    bgClass: 'bg-green-600',
    multiple: false,
    accept: '.xls,.xlsx,.csv',
  },
  // TOOL 10
  {
    id: 'jpg-to-pdf',
    name: 'JPG to PDF',
    category: 'convert-to-pdf',
    desc: 'Convert JPG, PNG, BMP, GIF, and TIFF images to PDF in seconds.',
    icon: Scan,
    bgClass: 'bg-amber-500',
    multiple: true,
    accept: 'image/*',
  },
  // TOOL 11
  {
    id: 'rotate',
    name: 'Rotate PDF',
    category: 'edit',
    desc: 'Rotate your PDFs the way you need them. You can even rotate multiple PDFs at once!',
    icon: RotateCw,
    bgClass: 'bg-indigo-500',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 12
  {
    id: 'page-numbers',
    name: 'Page Numbers',
    category: 'edit',
    desc: 'Add page numbers into PDFs with ease. Choose your positions, dimensions, typography.',
    icon: Hash,
    bgClass: 'bg-violet-500',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 13
  {
    id: 'watermark',
    name: 'Watermark',
    category: 'edit',
    desc: 'Stamp an image or text over your PDF in seconds. Choose typography, transparency and position.',
    icon: Stamp,
    bgClass: 'bg-pink-500',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 14
  {
    id: 'protect',
    name: 'Protect PDF',
    category: 'security',
    desc: 'Protect PDF files with a password. Encrypt PDF documents to prevent unauthorized access.',
    icon: Lock,
    bgClass: 'bg-rose-600',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 15
  {
    id: 'unlock',
    name: 'Unlock PDF',
    category: 'security',
    desc: 'Remove PDF password security, giving you the freedom to use your PDFs as you want.',
    icon: Unlock,
    bgClass: 'bg-cyan-600',
    multiple: false,
    accept: '.pdf',
  },
  // TOOL 16
  {
    id: 'sign',
    name: 'Sign PDF',
    category: 'security',
    desc: 'Sign yourself or request electronic signatures from others with verified stamps.',
    icon: PenTool,
    bgClass: 'bg-teal-600',
    multiple: false,
    accept: '.pdf',
  },
];

const CATEGORIES = [
  { id: 'all', label: 'All Tools' },
  { id: 'organize', label: 'Organize PDF' },
  { id: 'optimize', label: 'Optimize PDF' },
  { id: 'convert-to-pdf', label: 'Convert to PDF' },
  { id: 'convert-from-pdf', label: 'Convert from PDF' },
  { id: 'edit', label: 'Edit PDF' },
  { id: 'security', label: 'PDF Security' },
];

export default function PdfToolsPage() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeTool, setActiveTool] = useState(null);

  // STEP 4: Files state with metadata inspection
  const [fileList, setFileList] = useState([]); // array of { file, name, size, pageCount, isEncrypted, canOpen, error }
  const [isInspecting, setIsInspecting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [completedResult, setCompletedResult] = useState(null);

  // Tool Specific Configuration States (STEP 5)
  // Split
  const [splitMode, setSplitMode] = useState('ranges'); // 'ranges', 'all', 'everyN', 'selected'
  const [splitRanges, setSplitRanges] = useState('');
  const [splitEveryN, setSplitEveryN] = useState('1');
  const [splitMergeOutput, setSplitMergeOutput] = useState(false);

  // Compress
  const [compressLevel, setCompressLevel] = useState('recommended'); // 'low', 'recommended', 'high'

  // PDF to PPT
  const [pptMode, setPptMode] = useState('fidelity'); // 'fidelity', 'editable'

  // Excel to PDF
  const [excelOrientation, setExcelOrientation] = useState('landscape');

  // JPG to PDF
  const [jpgOrientation, setJpgOrientation] = useState('portrait');
  const [jpgMargin, setJpgMargin] = useState('20');

  // Rotate
  const [rotateAngle, setRotateAngle] = useState('90');
  const [rotateScope, setRotateScope] = useState('all');

  // Page Numbers
  const [pnPosition, setPnPosition] = useState('bottom-center');
  const [pnFormat, setPnFormat] = useState('Page {n} of {total}');
  const [pnSkipCover, setPnSkipCover] = useState(true);

  // Watermark
  const [wmType, setWmType] = useState('text');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState('0.25');
  const [wmRotation, setWmRotation] = useState('45');

  // Protect & Unlock
  const [protectPass, setProtectPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [unlockPass, setUnlockPass] = useState('');

  // Sign
  const [signerName, setSignerName] = useState('Arpit Tripathi');
  const [signInitials, setSignInitials] = useState('AT');
  const [signPageNum, setSignPageNum] = useState('1');

  // Signature canvas
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const filteredTools = selectedCategory === 'all'
    ? PDF_TOOLS
    : PDF_TOOLS.filter(t => t.category === selectedCategory);

  // STEP 1: Open tool
  const handleOpenTool = (tool) => {
    setActiveTool(tool);
    setFileList([]);
    setCompletedResult(null);
    setUploadProgress(0);
    setProcessing(false);
  };

  // STEP 12: Start new task
  const handleStartNewTask = () => {
    setFileList([]);
    setCompletedResult(null);
    setUploadProgress(0);
    setProcessing(false);
    setHasDrawn(false);
  };

  const handleClose = () => {
    setActiveTool(null);
    handleStartNewTask();
  };

  // STEP 2 & 3: Upload and inspect files
  const handleFilesSelected = async (e) => {
    const rawFiles = e.target.files ? Array.from(e.target.files) : [];
    if (rawFiles.length === 0) return;

    setIsInspecting(true);
    const fd = new FormData();
    rawFiles.forEach(f => fd.append('files', f));

    try {
      const res = await inspectPdfFiles(fd);
      const inspected = res.data.files || [];

      const newItems = rawFiles.map((file, i) => {
        const info = inspected[i] || {};
        return {
          file,
          name: file.name,
          size: file.size,
          pageCount: info.pageCount || 1,
          isEncrypted: !!info.isEncrypted,
          canOpen: info.canOpen !== false,
          error: info.error || null,
        };
      });

      if (activeTool.multiple) {
        setFileList(prev => [...prev, ...newItems]);
      } else {
        setFileList(newItems.slice(0, 1));
      }
    } catch (err) {
      toast.error('File pre-validation failed.');
    } finally {
      setIsInspecting(false);
    }
  };

  // Drag-and-drop ordering / Move up / Move down / Remove
  const moveFile = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= fileList.length) return;
    const updated = [...fileList];
    const [item] = updated.splice(index, 1);
    updated.splice(targetIdx, 0, item);
    setFileList(updated);
  };

  const removeFile = (index) => {
    setFileList(prev => prev.filter((_, i) => i !== index));
  };

  const sortAlphabetically = () => {
    const sorted = [...fileList].sort((a, b) => a.name.localeCompare(b.name));
    setFileList(sorted);
  };

  // Drawing signature handlers
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  // STEP 6: Execute Processing
  const handleExecute = async () => {
    if (fileList.length === 0) {
      toast.error('Please upload at least one valid document.');
      return;
    }

    if (activeTool.id === 'merge' && fileList.length < 2) {
      toast.error('Merge PDF requires at least two PDF files.');
      return;
    }

    setProcessing(true);
    setUploadProgress(10);

    const fd = new FormData();
    fd.append('tool', activeTool.id);
    fd.append('category', activeTool.category);

    fileList.forEach(item => fd.append('files', item.file));

    // Compile tool-specific options
    const options = {};
    if (activeTool.id === 'split') {
      options.mode = splitMode;
      options.pageRanges = splitRanges;
      options.nPages = parseInt(splitEveryN) || 1;
      options.mergeOutput = splitMergeOutput;
    } else if (activeTool.id === 'compress') {
      options.level = compressLevel;
    } else if (activeTool.id === 'pdf-to-powerpoint') {
      options.mode = pptMode;
    } else if (activeTool.id === 'excel-to-pdf') {
      options.orientation = excelOrientation;
    } else if (activeTool.id === 'jpg-to-pdf') {
      options.orientation = jpgOrientation;
      options.margin = parseInt(jpgMargin) || 0;
    } else if (activeTool.id === 'rotate') {
      options.angle = parseInt(rotateAngle) || 90;
      options.pages = rotateScope;
    } else if (activeTool.id === 'page-numbers') {
      options.position = pnPosition;
      options.format = pnFormat;
      options.skipCover = pnSkipCover;
    } else if (activeTool.id === 'watermark') {
      options.type = wmType;
      options.text = wmText;
      options.opacity = parseFloat(wmOpacity) || 0.25;
      options.rotation = parseInt(wmRotation) || 45;
    } else if (activeTool.id === 'protect') {
      if (!protectPass) {
        toast.error('Password is required.');
        setProcessing(false);
        return;
      }
      if (protectPass !== confirmPass) {
        toast.error('Password confirmation does not match.');
        setProcessing(false);
        return;
      }
      options.password = protectPass;
      options.confirmPassword = confirmPass;
    } else if (activeTool.id === 'unlock') {
      options.password = unlockPass;
    } else if (activeTool.id === 'sign') {
      options.signerName = signerName;
      options.initials = signInitials;
      options.pageNum = parseInt(signPageNum) || 1;
      if (hasDrawn && canvasRef.current) {
        options.signatureImage = canvasRef.current.toDataURL('image/png');
      }
    }

    fd.append('options', JSON.stringify(options));

    try {
      const res = await executePdfTool(fd, (pct) => setUploadProgress(pct));
      setUploadProgress(100);
      setCompletedResult(res.data);
      toast.success(`${activeTool.name} completed successfully!`);
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Operation failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-2 sm:px-4 py-4">
      {/* ── Top Header ── */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
          Every tool you need to work with PDFs in one place
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
          Every tool you need to use PDFs, at your fingertips. All 16 tools are 100% working, secure and easy to use! Merge, split, compress, convert, rotate, unlock, watermark and sign PDFs with verified precision.
        </p>

        {/* Categories Tab Pill Bar */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-4">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 ${
                selectedCategory === cat.id
                  ? 'bg-navy-700 text-white shadow-sm'
                  : 'bg-white dark:bg-navy-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-700 border border-gray-200 dark:border-navy-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── iLovePDF Style Tool Cards Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4">
        {filteredTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.id}
              onClick={() => handleOpenTool(tool)}
              className="group cursor-pointer bg-white dark:bg-navy-800/90 rounded-2xl p-5 border border-gray-100 dark:border-navy-700/60 shadow-sm hover:shadow-md hover:border-gray-200 dark:hover:border-navy-600 transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-10 h-10 rounded-xl ${tool.bgClass} flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                </div>

                <h3 className="font-bold text-gray-900 dark:text-white text-base group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {tool.name}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 leading-relaxed line-clamp-3">
                  {tool.desc}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-gray-50 dark:border-navy-700/40 flex items-center justify-between text-xs font-medium text-indigo-600 dark:text-indigo-400">
                <span>Open tool</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 12-STEP CONSISTENT STUDIO MODAL (Rendered at Root Portal to Cover Full Screen) ── */}
      {activeTool && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div className="bg-white dark:bg-navy-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-navy-700 max-w-2xl w-full p-5 sm:p-6 relative my-8">
            {/* Close Button */}
            <button
              onClick={handleClose}
              className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-navy-800"
            >
              <X className="w-5 h-5" />
            </button>

            {/* STEP 1: Tool Header */}
            <div className="flex items-center gap-3 mb-5 border-b border-gray-100 dark:border-navy-800 pb-4">
              <div className={`w-11 h-11 rounded-xl ${activeTool.bgClass} flex items-center justify-center shadow-sm`}>
                <activeTool.icon className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">{activeTool.name}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">{activeTool.desc}</p>
              </div>
            </div>

            {/* If completed, show STEP 10, 11, 12 */}
            {completedResult ? (
              <div className="text-center py-6 space-y-5">
                <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto animate-bounce" />
                <div>
                  <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">
                    Task Completed Successfully!
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Output: <span className="font-semibold text-gray-700 dark:text-gray-300">{completedResult.outputFileName}</span>
                    &nbsp;&bull;&nbsp;
                    Size: {(completedResult.convertedSize / 1024).toFixed(1)} KB
                    {completedResult.pageCount ? ` • ${completedResult.pageCount} page(s)` : ''}
                  </p>
                </div>

                {/* Additional Compression info */}
                {activeTool.id === 'compress' && completedResult.details && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl p-3 text-xs max-w-sm mx-auto text-emerald-800 dark:text-emerald-300">
                    <p className="font-semibold">Compression Metrics:</p>
                    <p>Original: {(completedResult.details.originalSize / 1024).toFixed(1)} KB &rarr; Compressed: {(completedResult.details.compressedSize / 1024).toFixed(1)} KB</p>
                    <p className="font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                      Reduced by {completedResult.details.reductionPercent}%
                    </p>
                  </div>
                )}

                {/* STEP 11 & 12: Download & Start New Task */}
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => downloadPdfBlob(completedResult.jobId, completedResult.outputFileName)}
                    className="btn-success text-xs px-6 py-2.5 flex items-center gap-2 shadow-md hover:scale-105 transition-transform"
                  >
                    <Download className="w-4 h-4" /> Download Result
                  </button>
                  <button
                    onClick={handleStartNewTask}
                    className="btn-secondary text-xs px-4 py-2.5"
                  >
                    Start New Task
                  </button>
                </div>
              </div>
            ) : (
              /* Ongoing workflow (STEPS 2-9) */
              <div className="space-y-5">
                {/* STEP 2 & 3: File Upload Zone */}
                <div>
                  <div
                    onClick={() => document.getElementById('modalFileInput')?.click()}
                    className="border-2 border-dashed border-gray-300 dark:border-navy-700 rounded-xl p-6 text-center cursor-pointer hover:border-indigo-500 transition-colors bg-gray-50/50 dark:bg-navy-800/40"
                  >
                    <input
                      id="modalFileInput"
                      type="file"
                      accept={activeTool.accept}
                      multiple={activeTool.multiple}
                      className="hidden"
                      onChange={handleFilesSelected}
                    />
                    <div className="w-10 h-10 mx-auto rounded-full bg-indigo-50 dark:bg-navy-700 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-2">
                      <Upload className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      {isInspecting ? 'Validating and inspecting files...' : 'Click to browse or drop file(s) here'}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1">
                      Supports {activeTool.accept.replace(/\./g, '').toUpperCase()} &bull; Max 100MB
                    </p>
                  </div>
                </div>

                {/* STEP 4: Uploaded Files List with details, ordering, remove */}
                {fileList.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300">
                      <span>Uploaded Files ({fileList.length}):</span>
                      {activeTool.multiple && fileList.length > 1 && (
                        <button
                          onClick={sortAlphabetically}
                          className="text-[11px] text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline"
                        >
                          <ArrowUpDown className="w-3 h-3" /> Sort A-Z
                        </button>
                      )}
                    </div>

                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                      {fileList.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 bg-gray-50 dark:bg-navy-800/80 rounded-lg border border-gray-200 dark:border-navy-700 text-xs"
                        >
                          <div className="flex items-center gap-2 truncate max-w-[280px] sm:max-w-[360px]">
                            <FileCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                            <div className="truncate">
                              <p className="truncate font-medium text-gray-800 dark:text-gray-200">{item.name}</p>
                              <p className="text-[10px] text-gray-400">
                                {(item.size / 1024).toFixed(1)} KB &bull; {item.pageCount} page(s)
                                {item.isEncrypted && ' • Protected'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {activeTool.multiple && (
                              <>
                                <button
                                  disabled={idx === 0}
                                  onClick={() => moveFile(idx, -1)}
                                  className="p-1 hover:bg-gray-200 dark:hover:bg-navy-700 rounded text-gray-500 disabled:opacity-30"
                                >
                                  <MoveUp className="w-3 h-3" />
                                </button>
                                <button
                                  disabled={idx === fileList.length - 1}
                                  onClick={() => moveFile(idx, 1)}
                                  className="p-1 hover:bg-gray-200 dark:hover:bg-navy-700 rounded text-gray-500 disabled:opacity-30"
                                >
                                  <MoveDown className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => removeFile(idx)}
                              className="p-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded text-red-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 5: Tool-Specific Configuration Panels */}
                <div className="border-t border-gray-100 dark:border-navy-800 pt-3">
                  {/* TOOL 2: SPLIT */}
                  {activeTool.id === 'split' && (
                    <div className="space-y-3">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Split Mode:</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { id: 'ranges', label: 'Custom Ranges' },
                          { id: 'all', label: 'Every Page' },
                          { id: 'everyN', label: 'Split Every N' },
                          { id: 'selected', label: 'Select Pages' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setSplitMode(m.id)}
                            className={`px-2 py-1.5 rounded-lg text-xs font-medium border ${
                              splitMode === m.id
                                ? 'bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-navy-700 dark:text-indigo-300'
                                : 'border-gray-200 dark:border-navy-700 text-gray-600 dark:text-gray-400'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {splitMode === 'ranges' && (
                        <div>
                          <label className="block text-[11px] text-gray-500 mb-1">
                            Enter Ranges (e.g. 1-3, 4-6):
                          </label>
                          <input
                            type="text"
                            value={splitRanges}
                            onChange={(e) => setSplitRanges(e.target.value)}
                            placeholder="1-3, 4-6"
                            className="input text-xs"
                          />
                        </div>
                      )}

                      {splitMode === 'everyN' && (
                        <div>
                          <label className="block text-[11px] text-gray-500 mb-1">Pages per split:</label>
                          <input
                            type="number"
                            min="1"
                            value={splitEveryN}
                            onChange={(e) => setSplitEveryN(e.target.value)}
                            className="input text-xs w-32"
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="checkbox"
                          id="chkMerge"
                          checked={splitMergeOutput}
                          onChange={(e) => setSplitMergeOutput(e.target.checked)}
                          className="rounded text-indigo-600"
                        />
                        <label htmlFor="chkMerge" className="text-xs text-gray-700 dark:text-gray-300">
                          Merge all selected ranges into one output PDF
                        </label>
                      </div>
                    </div>
                  )}

                  {/* TOOL 3: COMPRESS */}
                  {activeTool.id === 'compress' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Compression Preset:</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'low', label: 'Low', desc: 'Maximum quality' },
                          { id: 'recommended', label: 'Recommended', desc: 'Balanced' },
                          { id: 'high', label: 'High', desc: 'Smallest size' },
                        ].map((lvl) => (
                          <div
                            key={lvl.id}
                            onClick={() => setCompressLevel(lvl.id)}
                            className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                              compressLevel === lvl.id
                                ? 'bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-navy-700 dark:text-indigo-300'
                                : 'border-gray-200 dark:border-navy-700 text-gray-600 dark:text-gray-400'
                            }`}
                          >
                            <p className="font-semibold text-xs">{lvl.label}</p>
                            <p className="text-[10px] opacity-75">{lvl.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TOOL 5: PDF TO POWERPOINT */}
                  {activeTool.id === 'pdf-to-powerpoint' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Output Presentation Mode:</label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'fidelity', label: 'High-Fidelity Slides', desc: 'Visual slide preservation' },
                          { id: 'editable', label: 'Editable Elements', desc: 'Reconstruct text & layout' },
                        ].map((m) => (
                          <div
                            key={m.id}
                            onClick={() => setPptMode(m.id)}
                            className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                              pptMode === m.id
                                ? 'bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-navy-700 dark:text-indigo-300'
                                : 'border-gray-200 dark:border-navy-700 text-gray-600 dark:text-gray-400'
                            }`}
                          >
                            <p className="font-semibold text-xs">{m.label}</p>
                            <p className="text-[10px] opacity-75">{m.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TOOL 9: EXCEL TO PDF */}
                  {activeTool.id === 'excel-to-pdf' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Orientation:</label>
                      <select
                        value={excelOrientation}
                        onChange={(e) => setExcelOrientation(e.target.value)}
                        className="input text-xs"
                      >
                        <option value="landscape">Landscape (Recommended for tables)</option>
                        <option value="portrait">Portrait</option>
                      </select>
                    </div>
                  )}

                  {/* TOOL 10: JPG TO PDF */}
                  {activeTool.id === 'jpg-to-pdf' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Orientation:</label>
                        <select
                          value={jpgOrientation}
                          onChange={(e) => setJpgOrientation(e.target.value)}
                          className="input text-xs"
                        >
                          <option value="portrait">Portrait</option>
                          <option value="landscape">Landscape</option>
                          <option value="original">Original Image Dimensions</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Margins (px):</label>
                        <input
                          type="number"
                          value={jpgMargin}
                          onChange={(e) => setJpgMargin(e.target.value)}
                          className="input text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* TOOL 11: ROTATE PDF */}
                  {activeTool.id === 'rotate' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Rotation Angle:</label>
                      <select
                        value={rotateAngle}
                        onChange={(e) => setRotateAngle(e.target.value)}
                        className="input text-xs"
                      >
                        <option value="90">90° Clockwise</option>
                        <option value="180">180° Half Turn</option>
                        <option value="270">270° Counter-Clockwise</option>
                      </select>
                    </div>
                  )}

                  {/* TOOL 12: PAGE NUMBERS */}
                  {activeTool.id === 'page-numbers' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Position:</label>
                        <select
                          value={pnPosition}
                          onChange={(e) => setPnPosition(e.target.value)}
                          className="input text-xs"
                        >
                          <option value="bottom-center">Bottom Center</option>
                          <option value="bottom-right">Bottom Right</option>
                          <option value="bottom-left">Bottom Left</option>
                          <option value="top-center">Top Center</option>
                          <option value="top-right">Top Right</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Format:</label>
                        <select
                          value={pnFormat}
                          onChange={(e) => setPnFormat(e.target.value)}
                          className="input text-xs"
                        >
                          <option value="Page {n} of {total}">Page 1 of 10</option>
                          <option value="1, 2, 3">1, 2, 3 (Plain)</option>
                          <option value="Page {n}">Page 1</option>
                        </select>
                      </div>
                      <div className="col-span-2 flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="chkSkipCover"
                          checked={pnSkipCover}
                          onChange={(e) => setPnSkipCover(e.target.checked)}
                          className="rounded text-indigo-600"
                        />
                        <label htmlFor="chkSkipCover" className="text-xs text-gray-700 dark:text-gray-300">
                          Skip First / Cover Page
                        </label>
                      </div>
                    </div>
                  )}

                  {/* TOOL 13: WATERMARK */}
                  {activeTool.id === 'watermark' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Watermark Text:</label>
                        <input
                          type="text"
                          value={wmText}
                          onChange={(e) => setWmText(e.target.value)}
                          className="input text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Opacity: {Math.round(parseFloat(wmOpacity) * 100)}%</label>
                          <input
                            type="range"
                            min="0.1"
                            max="0.9"
                            step="0.05"
                            value={wmOpacity}
                            onChange={(e) => setWmOpacity(e.target.value)}
                            className="w-full"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Rotation Angle:</label>
                          <select
                            value={wmRotation}
                            onChange={(e) => setWmRotation(e.target.value)}
                            className="input text-xs"
                          >
                            <option value="45">45° Diagonal</option>
                            <option value="0">0° Horizontal</option>
                            <option value="90">90° Vertical</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TOOL 14: PROTECT */}
                  {activeTool.id === 'protect' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">New Password:</label>
                        <input
                          type="password"
                          value={protectPass}
                          onChange={(e) => setProtectPass(e.target.value)}
                          placeholder="Enter password"
                          className="input text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Confirm Password:</label>
                        <input
                          type="password"
                          value={confirmPass}
                          onChange={(e) => setConfirmPass(e.target.value)}
                          placeholder="Confirm password"
                          className="input text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* TOOL 15: UNLOCK */}
                  {activeTool.id === 'unlock' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Password:</label>
                      <input
                        type="password"
                        value={unlockPass}
                        onChange={(e) => setUnlockPass(e.target.value)}
                        placeholder="Enter the PDF password to unlock"
                        className="input text-xs"
                      />
                    </div>
                  )}

                  {/* TOOL 16: SIGN PDF */}
                  {activeTool.id === 'sign' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Signer Name:</label>
                          <input
                            type="text"
                            value={signerName}
                            onChange={(e) => setSignerName(e.target.value)}
                            className="input text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Initials:</label>
                          <input
                            type="text"
                            value={signInitials}
                            onChange={(e) => setSignInitials(e.target.value)}
                            className="input text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Draw Signature Stamp:</label>
                          <button
                            type="button"
                            onClick={clearCanvas}
                            className="text-[11px] text-red-500 hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                        <canvas
                          ref={canvasRef}
                          width={320}
                          height={90}
                          onMouseDown={startDrawing}
                          onMouseMove={draw}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          className="w-full bg-white dark:bg-navy-800 border border-gray-300 dark:border-navy-700 rounded-lg cursor-crosshair shadow-inner"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* STEP 7: Upload / Processing Progress */}
                {processing && (
                  <div className="space-y-1 pt-2">
                    <div className="flex justify-between text-xs text-gray-500 font-medium">
                      <span>Processing document...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-navy-800 rounded-full h-2">
                      <div
                        className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* STEP 6: Execute Button */}
                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-navy-800">
                  <button
                    onClick={handleClose}
                    className="btn-secondary text-xs px-4 py-2"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleExecute}
                    disabled={processing || fileList.length === 0}
                    className="btn-primary text-xs px-5 py-2 flex items-center gap-2"
                  >
                    {processing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {processing ? 'Processing...' : `Execute ${activeTool.name}`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
