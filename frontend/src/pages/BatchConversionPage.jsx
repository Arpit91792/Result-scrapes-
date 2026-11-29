import React, { useState, useEffect } from 'react';
import {
  Layers, Upload, CheckCircle, AlertCircle, RefreshCw, Download,
  Trash2, Archive, FileText, ArrowRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getSupportedFormats, convertBatchFiles, getBatchDownloadUrl
} from '../services/fileConverterApi';

export default function BatchConversionPage() {
  const [matrix, setMatrix] = useState({});
  const [files, setFiles] = useState([]);
  const [targetFormat, setTargetFormat] = useState('pdf');
  const [converting, setConverting] = useState(false);
  const [batchId, setBatchId] = useState(null);
  const [completedBatch, setCompletedBatch] = useState(false);

  useEffect(() => {
    getSupportedFormats().then((res) => {
      setMatrix(res.data?.matrix || {});
    }).catch(() => {});
  }, []);

  const handleFilesInput = (e) => {
    if (e.target.files) {
      const incoming = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...incoming].slice(0, 20));
      setCompletedBatch(false);
      setBatchId(null);
    }
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const clearAll = () => {
    setFiles([]);
    setBatchId(null);
    setCompletedBatch(false);
  };

  const handleBatchConvert = async () => {
    if (files.length === 0) {
      toast.error('Please upload at least one file.');
      return;
    }

    setConverting(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });
    formData.append('targetFormat', targetFormat);

    try {
      const res = await convertBatchFiles(formData);
      if (res.data?.batchId) {
        setBatchId(res.data.batchId);
        setCompletedBatch(true);
        toast.success(`Batch conversion completed for ${files.length} file(s)!`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Batch conversion failed');
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Layers className="w-6 h-6 text-indigo-600" />
          Batch File Conversion
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Convert up to 20 files simultaneously to a common format and download them all as a single ZIP archive.
        </p>
      </div>

      {/* Upload & Target Configuration Card */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Convert All Files To:
            </label>
            <select
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value)}
              disabled={converting}
              className="bg-white dark:bg-navy-900 border border-gray-300 dark:border-navy-700 rounded-lg px-3 py-1.5 text-sm uppercase font-mono text-gray-800 dark:text-gray-200 outline-none"
            >
              {['pdf', 'docx', 'txt', 'png', 'jpg', 'webp', 'csv', 'xlsx'].map((fmt) => (
                <option key={fmt} value={fmt}>
                  .{fmt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="batchFileInput"
              className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4" /> Add Files
            </label>
            <input
              id="batchFileInput"
              type="file"
              multiple
              className="hidden"
              onChange={handleFilesInput}
              disabled={converting}
            />

            {files.length > 0 && (
              <button
                onClick={clearAll}
                disabled={converting}
                className="btn-secondary text-xs py-2 px-3 text-red-500 hover:text-red-700 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear All
              </button>
            )}
          </div>
        </div>

        {/* Selected Files List */}
        {files.length === 0 ? (
          <div className="p-8 border-2 border-dashed border-gray-300 dark:border-navy-700 rounded-xl text-center">
            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
              No files selected. Click "Add Files" above to begin.
            </p>
          </div>
        ) : (
          <div className="border border-gray-200 dark:border-navy-700 rounded-lg divide-y divide-gray-100 dark:divide-navy-800 max-h-80 overflow-y-auto">
            {files.map((f, idx) => (
              <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                  <span className="font-medium text-gray-800 dark:text-gray-200 truncate">{f.name}</span>
                  <span className="text-gray-400">({(f.size / (1024 * 1024)).toFixed(2)} MB)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-indigo-600 dark:text-indigo-400 font-mono flex items-center gap-1">
                    &rarr; .{targetFormat.toUpperCase()}
                  </span>
                  {!converting && (
                    <button
                      onClick={() => removeFile(idx)}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Action Button & ZIP download */}
        {files.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Total: {files.length} file(s)
            </span>

            <div className="flex items-center gap-3">
              {!completedBatch ? (
                <button
                  onClick={handleBatchConvert}
                  disabled={converting}
                  className="btn-primary text-sm px-6 py-2 flex items-center gap-2"
                >
                  {converting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Converting {files.length} Files...
                    </>
                  ) : (
                    <>
                      <Layers className="w-4 h-4" /> Convert All
                    </>
                  )}
                </button>
              ) : (
                <a
                  href={getBatchDownloadUrl(batchId)}
                  download
                  className="btn-primary text-sm px-6 py-2 bg-green-600 hover:bg-green-700 flex items-center gap-2"
                >
                  <Archive className="w-4 h-4" /> Download All (ZIP)
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
