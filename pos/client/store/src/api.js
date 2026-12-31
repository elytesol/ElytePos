const BASE = '/api/store';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
      ...options
    });
  } catch {
    throw new Error('Cannot reach the store right now. Please try again.');
  }

  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok || payload?.success === false) {
    throw new Error(payload?.message || `Request failed (${response.status})`);
  }
  return payload || {};
}

const unwrap = (payload) => payload?.data || payload;

export function getCatalog() {
  return request('/catalog').then((payload) => ({
    store: payload.store || payload.data?.store || {},
    categories: payload.categories || payload.data?.categories || [],
    products: payload.products || payload.data?.products || [],
    themes: payload.themes || payload.data?.themes || []
  }));
}

export function getThemes() {
  return request('/themes').then((payload) => payload.themes || payload.data || []);
}

export function placeOrder(order) {
  return request('/orders', { method: 'POST', body: JSON.stringify(order) });
}

export function getOrder(orderNo) {
  return request(`/orders/${encodeURIComponent(orderNo)}`).then(unwrap);
}

/* Optional endpoints added by the coordinator; callers fall back to catalog / single order lookup. */
export function getProduct(id) {
  return request(`/products/${encodeURIComponent(id)}`).then(unwrap);
}

export function lookupOrders({ order_no = '', phone = '' } = {}) {
  const params = new URLSearchParams();
  if (order_no.trim()) params.set('order_no', order_no.trim());
  if (phone.trim()) params.set('phone', phone.trim());
  return request(`/orders/lookup?${params.toString()}`).then(unwrap);
}

export function formatMoney(value, symbol = 'KSh') {
  const amount = Number(value) || 0;
  return `${symbol} ${amount.toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-KE', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

export function normalizePhone(value) {
  if (!value) return '';
  let digits = String(value).replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `254${digits.slice(1)}`;
  else if (/^[17]\d{8}$/.test(digits)) digits = `254${digits}`;
  return /^254\d{9}$/.test(digits) ? digits : '';
}

export function whatsappUrl(number, text = '') {
  const normalized = normalizePhone(number);
  if (!normalized) return '';
  return `https://wa.me/${normalized}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
