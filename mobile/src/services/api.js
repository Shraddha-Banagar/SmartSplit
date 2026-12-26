import axios from 'axios';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

function resolveApiUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured && configured.trim()) return configured.trim().replace(/\/+$/, '');
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoClient?.hostUri;
  const host = hostUri?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:8000`;
  return 'http://10.0.2.2:8000';
}

const API_URL = resolveApiUrl();
const TOKEN_KEY = 'smartsplit_token';

export const tokenStore = {
  async get() {
    try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
  },
  async set(token) {
    try { await SecureStore.setItemAsync(TOKEN_KEY, token); } catch {}
  },
  async clear() {
    try { await SecureStore.deleteItemAsync(TOKEN_KEY); } catch {}
  },
};

const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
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
    const url = `${err?.config?.baseURL || API_URL}${err?.config?.url || ''}`;
    console.log('[SmartSplit API] Network/config error:', err?.message, url);
    return `Cannot reach server at ${url}. ${err?.message || 'Network error'}.`;
  }
  console.log('[SmartSplit API] Error:', err?.response?.status, err?.response?.data);
  return err?.message || fallback;
}

export default api;
