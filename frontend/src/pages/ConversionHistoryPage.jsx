import React, { useState, useEffect } from 'react';
import {
  History, Download, Trash2, CheckCircle, AlertCircle, RefreshCw, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getConversionHistory, deleteConversionHistory, getDownloadUrl
} from '../services/fileConverterApi';

export default function ConversionHistoryPage() {
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ total: 0, successful: 0, failed: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await getConversionHistory();
      setHistory(res.data?.history || []);
      setStats(res.data?.stats || { total: 0, successful: 0, failed: 0 });
    } catch (err) {
      toast.error('Failed to load conversion history.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteConversionHistory(id);
      setHistory((prev) => prev.filter((item) => item._id !== id));
      toast.success('Record removed.');
    } catch (err) {
      toast.error('Failed to delete record.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <History className="w-6 h-6 text-indigo-600" />
            Conversion History
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            View your recent file conversions, status, and download links.
          </p>
        </div>
        <button
          onClick={loadData}
          className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">Total Conversions</p>
            <p className="text-2xl font-bold text-gray-800 dark:text-gray-100 mt-0.5">{stats.total}</p>
          </div>
          <FileText className="w-8 h-8 text-indigo-500 opacity-80" />
        </div>
        <div className="card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">Successful</p>
            <p className="text-2xl font-bold text-green-600 mt-0.5">{stats.successful}</p>
          </div>
          <CheckCircle className="w-8 h-8 text-green-500 opacity-80" />
        </div>
        <div className="card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">Failed</p>
            <p className="text-2xl font-bold text-red-600 mt-0.5">{stats.failed}</p>
          </div>
          <AlertCircle className="w-8 h-8 text-red-500 opacity-80" />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-gray-50 dark:bg-navy-800 border-b border-gray-200 dark:border-navy-700 text-gray-500 dark:text-gray-400">
              <th className="py-3 px-4 font-semibold">Original File</th>
              <th className="py-3 px-4 font-semibold">Format</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold">Size</th>
              <th className="py-3 px-4 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-navy-800">
            {loading ? (
              <tr>
                <td colSpan="6" className="py-8 text-center text-gray-400">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                  Loading conversion history...
                </td>
              </tr>
            ) : history.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-8 text-center text-gray-400">
                  No conversion records found.
                </td>
              </tr>
            ) : (
              history.map((row) => (
                <tr key={row._id} className="hover:bg-gray-50/50 dark:hover:bg-navy-800/40">
                  <td className="py-3 px-4 font-medium text-gray-800 dark:text-gray-200 max-w-xs truncate">
                    {row.originalFileName}
                  </td>
                  <td className="py-3 px-4 font-mono uppercase text-indigo-600 dark:text-indigo-400">
                    .{row.sourceFormat} &rarr; .{row.targetFormat}
                  </td>
                  <td className="py-3 px-4">
                    {row.status === 'completed' ? (
                      <span className="inline-flex items-center gap-1 text-green-600 bg-green-50 dark:bg-green-950/40 px-2 py-0.5 rounded-full font-medium">
                        <CheckCircle className="w-3 h-3" /> Completed
                      </span>
                    ) : row.status === 'failed' ? (
                      <span className="inline-flex items-center gap-1 text-red-600 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded-full font-medium" title={row.errorMessage}>
                        <AlertCircle className="w-3 h-3" /> Failed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-yellow-600 bg-yellow-50 dark:bg-yellow-950/40 px-2 py-0.5 rounded-full font-medium">
                        <RefreshCw className="w-3 h-3 animate-spin" /> Processing
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-gray-500">
                    {row.originalSize ? `${(row.originalSize / 1024).toFixed(1)} KB` : '—'}
                  </td>
                  <td className="py-3 px-4 text-gray-400">
                    {new Date(row.createdAt).toLocaleDateString()} {new Date(row.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    {row.status === 'completed' && (
                      <a
                        href={getDownloadUrl(row._id)}
                        download
                        className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-medium"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </a>
                    )}
                    <button
                      onClick={() => handleDelete(row._id)}
                      className="text-gray-400 hover:text-red-500"
                      title="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
