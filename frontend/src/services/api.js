
import axios from 'axios';

const API_ORIGIN = (
    import.meta.env.VITE_API_URL || ''
).replace(/\/+$/, '');

const api = axios.create({
    baseURL: API_ORIGIN
        ? `${API_ORIGIN}/api`
        : '/api',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json'
    }
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            window.location.href = '/login';
        }

        return Promise.reject(error);
    }
);

export default api;
