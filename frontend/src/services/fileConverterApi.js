import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5002/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getSupportedFormats = () => api.get('/file-converter/supported-formats');

export const convertSingleFile = (formData, onProgress) => {
  return api.post('/file-converter/convert', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percentCompleted);
      }
    },
  });
};

export const convertBatchFiles = (formData, onProgress) => {
  return api.post('/file-converter/batch', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percentCompleted);
      }
    },
  });
};

export const getJobStatus = (jobId) => api.get(`/file-converter/status/${jobId}`);

export const getConversionHistory = () => api.get('/file-converter/history');

export const deleteConversionHistory = (id) => api.delete(`/file-converter/history/${id}`);

export const mergePdfs = (formData) => api.post('/file-converter/pdf/merge', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});

export const splitPdf = (formData) => api.post('/file-converter/pdf/split', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});

export const compressPdf = (formData) => api.post('/file-converter/pdf/compress', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});

export const getDownloadUrl = (jobId) => {
  const token = localStorage.getItem('token');
  return `${api.defaults.baseURL}/file-converter/download/${jobId}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
};

export const getBatchDownloadUrl = (batchId) => {
  const token = localStorage.getItem('token');
  return `${api.defaults.baseURL}/file-converter/batch-download/${batchId}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
};

export const downloadConvertedBlob = async (jobId, defaultFilename = 'converted_file') => {
  const response = await api.get(`/file-converter/download/${jobId}`, {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  
  // Try to get filename from content-disposition header if available
  const disposition = response.headers['content-disposition'];
  let filename = defaultFilename;
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (match && match[1]) {
      filename = match[1].replace(/['"]/g, '');
    }
  }
  
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
