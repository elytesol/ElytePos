import { getSettings } from './settings.js';

const GRAPH_API = 'https://graph.facebook.com/v20.0';

export const ORDER_STATUS_COPY = {
  pending: {
    label: 'Pending',
    message: 'We have received your order and it is awaiting confirmation.'
  },
  processing: {
    label: 'Processing',
    message: 'We are preparing your order now.'
  },
  dispatched: {
    label: 'Dispatched',
    message: 'Your order is on its way to you!'
  },
  delivered: {
    label: 'Delivered',
    message: 'Your order has been delivered. Thank you for shopping with us!'
  }
};

/** Normalise a Kenyan phone number to the 254XXXXXXXXX format required by Meta. */
export function normalizeWhatsAppNumber(value) {
  if (value === undefined || value === null) return '';
  let digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('254')) {
    // already in international format
  } else if (digits.startsWith('0')) {
    digits = `254${digits.slice(1)}`;
  } else if (/^[17]\d{8}$/.test(digits)) {
    digits = `254${digits}`;
  }
  return /^254\d{9}$/.test(digits) ? digits : '';
}

/** Relative path used by the standalone storefront's tracking route. */
export function customerTrackingUrl(orderNo) {
  return `/store/track/${encodeURIComponent(String(orderNo || '').trim())}`;
}

/** Absolute tracking link when a public origin is configured, relative path otherwise. */
export function trackingLink(orderNo) {
  const origin = String(
    process.env.ELYTEPOS_STORE_URL ||
    process.env.ELYTEPOS_PUBLIC_URL ||
    process.env.APP_URL ||
    ''
  ).trim().replace(/\/+$/, '');
  return `${origin}${customerTrackingUrl(orderNo)}`;
}

function formatAmount(amount, currency = 'KSh') {
  return `${currency} ${Number(amount || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

/**
 * Send a plain-text template-free WhatsApp Cloud API message.
 * Never throws: returns { sent: true, ... } or { sent: false, reason }.
 */
export async function sendWhatsAppMessage(to, message) {
  try {
    const body = String(message || '').trim();
    if (!body) return { sent: false, reason: 'Empty message' };

    let settings = {};
    try { settings = getSettings(); } catch (error) {
      return { sent: false, reason: `Could not load settings: ${error.message}` };
    }
    const token = String(settings.whatsapp_token || '').trim();
    const phoneId = String(settings.whatsapp_phone_id || '').trim();
    if (!token || !phoneId) return { sent: false, reason: 'WhatsApp Cloud API is not configured' };

    const recipient = normalizeWhatsAppNumber(to);
    if (!recipient) return { sent: false, reason: 'Invalid recipient phone number' };

    const response = await fetch(`${GRAPH_API}/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { body }
      }),
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      let detail = '';
      try {
        const errorBody = await response.json();
        detail = errorBody?.error?.message || JSON.stringify(errorBody);
      } catch {
        detail = (await response.text()).slice(0, 200);
      }
      return { sent: false, reason: `Meta API returned ${response.status}${detail ? `: ${detail}` : ''}` };
    }

    const payload = await response.json().catch(() => ({}));
    return { sent: true, message_id: payload?.messages?.[0]?.id || null };
  } catch (error) {
    return { sent: false, reason: error?.message || 'WhatsApp delivery failed' };
  }
}

export function formatOrderConfirmationMessage(order, store = {}) {
  const business = store.business_name || store.businessName || 'our store';
  const currency = store.currency_symbol || 'KSh';
  const lines = [
    `Thank you for ordering from ${business}!`,
    `Order number: ${order.order_no}`,
    `Total: ${formatAmount(order.total, currency)}`,
    `Payment method: ${order.payment_method === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'}`
  ];
  if (order.payment_method === 'MPESA') {
    const details = [];
    if (store.mpesa_paybill) details.push(`Paybill ${store.mpesa_paybill}`);
    if (store.mpesa_till) details.push(`Till ${store.mpesa_till}`);
    if (details.length) lines.push(`M-Pesa details: ${details.join(' / ')} · Use your order number as the reference.`);
  }
  if (order.payment_reference) lines.push(`Payment reference: ${order.payment_reference}`);
  lines.push(`Track your order: ${trackingLink(order.order_no)}`);
  return lines.join('\n');
}

export function formatNewOrderMessage(order, store = {}) {
  const currency = store.currency_symbol || 'KSh';
  const lines = [
    `New online order: ${order.order_no}`,
    `Customer: ${order.customer_name || 'Walk-in'} (${order.customer_phone || 'no phone'})`,
    `Delivery: ${order.customer_address || 'Not provided'}`,
    `Items: ${Array.isArray(order.items) ? order.items.length : 0}`,
    `Total: ${formatAmount(order.total, currency)}`,
    `Payment: ${order.payment_method === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'}${order.payment_reference ? ` (Ref: ${order.payment_reference})` : ''}`
  ];
  if (order.notes) lines.push(`Notes: ${order.notes}`);
  return lines.join('\n');
}

export function formatStatusUpdateMessage(order, status, note = '') {
  const key = String(status || '').toLowerCase();
  const copy = ORDER_STATUS_COPY[key] || { label: key, message: `Your order status is now ${key}.` };
  const lines = [
    `Order ${order.order_no} update`,
    `New status: ${copy.label}`,
    copy.message
  ];
  if (note) lines.push(`Note: ${note}`);
  lines.push(`Track your order: ${trackingLink(order.order_no)}`);
  return lines.join('\n');
}
