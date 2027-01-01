import dayjs from 'dayjs';

export const TOKEN_KEY = 'elytepos_token';
export const USER_KEY = 'elytepos_user';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function withQuery(path, params) {
  if (!params) return path;
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  });
  const search = query.toString();
  return search ? `${path}${path.includes('?') ? '&' : '?'}${search}` : path;
}

async function request(method, path, body, options = {}) {
  const headers = { Accept: options.text ? 'text/html' : 'application/json' };
  const hasBody = body !== undefined && body !== null;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (hasBody && !isForm) headers['Content-Type'] = 'application/json';

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: hasBody ? (isForm ? body : JSON.stringify(body)) : undefined
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }

  let payload = null;
  try {
    payload = options.text ? await response.text() : await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = (payload && payload.message) || `Request failed (${response.status})`;
    if (response.status === 401 && token) {
      clearToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('elytepos:unauthorized', { detail: { message } }));
      }
    }
    const error = new Error(message);
    error.status = response.status;
    error.code = payload && payload.code;
    throw error;
  }

  return payload || {};
}

export const api = {
  get: (path, params) => request('GET', withQuery(path, params)),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  del: (path, body) => request('DELETE', path, body),
  /** Multipart upload (FormData); the auth header is added automatically. */
  upload: (path, formData) => request('POST', path, formData),
  /** Raw text request (used for printable HTML receipts, keeps the auth header). */
  text: (path) => request('GET', path, undefined, { text: true })
};

export function formatMoney(value, symbol = 'KSh') {
  const amount = Number(value) || 0;
  return `${symbol} ${amount.toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatCompactMoney(value, symbol = 'KSh') {
  const amount = Number(value) || 0;
  return `${symbol} ${new Intl.NumberFormat('en-KE', {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(amount)}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = dayjs(value);
  return date.isValid() ? date.format('DD MMM YYYY') : '—';
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = dayjs(value);
  return date.isValid() ? date.format('DD MMM YYYY, HH:mm') : '—';
}

export function toDateInput(value) {
  return dayjs(value).format('YYYY-MM-DD');
}

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
