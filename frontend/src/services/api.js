import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',
});

export function getApiErrorMessage(err, fallback = 'Something went wrong') {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const msgs = detail.map((d) => d?.msg || d?.message || (d?.loc ? `${d.loc.join('.')}: ${d.msg}` : null)).filter(Boolean);
    if (msgs.length) return msgs.join(', ');
  }
  if (typeof detail === 'object' && detail?.message) return detail.message;

  if (!err?.response) {
    // Network/CORS/DNS/connection error (no HTTP response received).
    console.error('[SmartSplit API] Network error:', {
      message: err?.message,
      code: err?.code,
      baseURL: err?.config?.baseURL,
      url: err?.config?.url,
      method: err?.config?.method,
    });
    const base = err?.config?.baseURL || (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000');
    return `Cannot reach server at ${base}. ${err?.message || 'Network Error'}. Check backend is running and CORS allows this origin.`;
  }

  console.error('[SmartSplit API] Request failed:', err?.response?.status, err?.response?.data);
  return err?.message || fallback;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ss_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('ss_token');
      localStorage.removeItem('ss_user');
      // avoid redirect loop on auth pages
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default api;
