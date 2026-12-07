import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

const WRITE_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const PUBLIC_AUTH_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/google',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
];

let csrfToken = '';
let pendingCsrfFetch = null;

export function setCsrfToken(token) {
  csrfToken = typeof token === 'string' ? token : '';
}

export function getCsrfToken() {
  return csrfToken;
}

export function buildApiUrl(path = '') {
  if (!path) return API_BASE_URL || '/';
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}

export function resolveMediaUrl(url = '') {
  if (!url) return '';
  if (url.startsWith('/uploads/')) {
    return buildApiUrl(url);
  }
  return url;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL || undefined,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'fetch',
  },
});

const fetchCsrfToken = async () => {
  if (!pendingCsrfFetch) {
    pendingCsrfFetch = apiClient
      .get('/api/auth/csrf')
      .then((res) => {
        const nextToken = res?.data?.csrfToken || '';
        setCsrfToken(nextToken);
        return nextToken;
      })
      .finally(() => {
        pendingCsrfFetch = null;
      });
  }
  return pendingCsrfFetch;
};

apiClient.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  const url = config.url || '';
  const isFormData = typeof FormData !== 'undefined' && config.data instanceof FormData;

  if (isFormData && config.headers) {
    delete config.headers['Content-Type'];
  }

  if (WRITE_METHODS.has(method)) {
    const isPublicAuth = PUBLIC_AUTH_PATHS.some((prefix) => url.startsWith(prefix));
    if (!csrfToken && !isPublicAuth) {
      await fetchCsrfToken().catch(() => '');
    }
    if (csrfToken) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (response?.data && Object.prototype.hasOwnProperty.call(response.data, 'csrfToken')) {
      setCsrfToken(response.data.csrfToken || '');
    }
    return response;
  },
  async (err) => {
    const originalRequest = err?.config;
    const status = err?.response?.status;
    const serverMessage = err?.response?.data?.error || err?.response?.data?.message || '';

    if (
      status === 403 &&
      originalRequest &&
      !originalRequest._csrfRetried &&
      /csrf/i.test(serverMessage)
    ) {
      originalRequest._csrfRetried = true;
      const refreshed = await fetchCsrfToken().catch(() => '');
      if (refreshed) {
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers['X-CSRF-Token'] = refreshed;
        return apiClient(originalRequest);
      }
    }

    const message = !err?.response
      ? 'Unable to reach the server. Please check your connection and try again.'
      : serverMessage || 'Something went wrong.';

    const normalized = new Error(message);
    normalized.status = status;
    normalized.data = err?.response?.data ?? null;
    normalized.cause = err;
    return Promise.reject(normalized);
  },
);

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, params, signal } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = { ...headers };

  if (body !== undefined && !isFormData && typeof body === 'object' && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  const response = await apiClient.request({
    url: path,
    method,
    data: body,
    headers: requestHeaders,
    params,
    signal,
  });

  return response.data;
}

export function formatShortDate(dateValue) {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMessageTime(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function createSubmissionToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
