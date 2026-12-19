import 'dotenv/config';
import {
  getDb,
  findOrderById,
  findOrderByCheckoutId,
  findClientById,
  createLicenseForOrder,
  insertEvent,
} from './db.js';
import { sendWelcome } from './reminders.js';
import { ApiError, normalizePhone, nowIso } from './utils.js';

/**
 * Demo mode is on when explicitly enabled, or by default in non-production
 * environments where no real M-Pesa credentials have been configured.
 */
export function isDemoMode() {
  const explicit = process.env.DEMO_MODE;
  if (explicit !== undefined && explicit !== '') return explicit === 'true';
  const hasCredentials = Boolean(
    process.env.MPESA_CONSUMER_KEY && process.env.MPESA_CONSUMER_SECRET &&
    process.env.MPESA_SHORTCODE && process.env.MPESA_PASSKEY
  );
  return (process.env.NODE_ENV || 'development') !== 'production' && !hasCredentials;
}

function envCredentials() {
  return {
    paybill: process.env.MPESA_PAYBILL || process.env.MPESA_SHORTCODE || '',
    till: process.env.MPESA_TILL || '',
    shortcode: process.env.MPESA_SHORTCODE || '',
    passkey: process.env.MPESA_PASSKEY || '',
    consumer_key: process.env.MPESA_CONSUMER_KEY || '',
    consumer_secret: process.env.MPESA_CONSUMER_SECRET || '',
    env: process.env.MPESA_ENV || 'sandbox',
    callback_url: process.env.MPESA_CALLBACK_URL || '',
  };
}

/** Global env credentials, overridden by credentials saved on the client. */
export function getCredentials(client = null) {
  const base = envCredentials();
  if (!client) return base;
  const pick = (value, fallback) => (value ? String(value) : fallback);
  return {
    paybill: pick(client.mpesa_paybill, base.paybill),
    till: pick(client.mpesa_till, base.till),
    shortcode: pick(client.mpesa_shortcode, base.shortcode),
    passkey: pick(client.mpesa_passkey, base.passkey),
    consumer_key: pick(client.mpesa_consumer_key, base.consumer_key),
    consumer_secret: pick(client.mpesa_consumer_secret, base.consumer_secret),
    env: pick(client.mpesa_env, base.env),
    callback_url: base.callback_url,
  };
}

function baseUrl(env) {
  return String(env).toLowerCase() === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

/** Exchange consumer key/secret for a Daraja OAuth access token. */
export async function getAccessToken(creds) {
  if (!creds.consumer_key || !creds.consumer_secret) {
    throw new ApiError(500, 'MPESA_NOT_CONFIGURED', 'M-Pesa credentials are not configured');
  }
  const url = `${baseUrl(creds.env)}/oauth/v1/generate?grant_type=client_credentials`;
  const basic = Buffer.from(`${creds.consumer_key}:${creds.consumer_secret}`).toString('base64');
  let res;
  try {
    res = await fetch(url, { method: 'GET', headers: { Authorization: `Basic ${basic}` } });
  } catch (err) {
    throw new ApiError(502, 'MPESA_UNAVAILABLE', `M-Pesa request failed: ${err.message}`);
  }
  if (!res.ok) {
    throw new ApiError(502, 'MPESA_AUTH_FAILED', `M-Pesa authentication failed (HTTP ${res.status})`);
  }
  let data;
  try { data = await res.json(); } catch { data = null; }
  if (!data || !data.access_token) {
    throw new ApiError(502, 'MPESA_AUTH_FAILED', 'M-Pesa authentication returned no access token');
  }
  return data.access_token;
}

/** Initiate a Daraja STK push. Returns the checkout request id. */
export async function stkPush({ phone, amount, orderId, client = null }) {
  const creds = getCredentials(client);
  if (!creds.shortcode || !creds.passkey) {
    throw new ApiError(500, 'MPESA_NOT_CONFIGURED', 'M-Pesa shortcode and passkey are not configured');
  }
  const token = await getAccessToken(creds);
  const timestamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const password = Buffer.from(`${creds.shortcode}${creds.passkey}${timestamp}`).toString('base64');
  const msisdn = normalizePhone(phone);
  const callbackURL = creds.callback_url;
  if (!callbackURL) {
    throw new ApiError(500, 'MPESA_NOT_CONFIGURED', 'MPESA_CALLBACK_URL is not configured');
  }

  const payload = {
    BusinessShortCode: creds.shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Math.round(Number(amount)),
    PartyA: msisdn,
    PartyB: creds.shortcode,
    PhoneNumber: msisdn,
    CallBackURL: callbackURL,
    AccountReference: `ELYTE-${orderId}`,
    TransactionDesc: 'ElytePOS subscription',
  };

  let res;
  try {
    res = await fetch(`${baseUrl(creds.env)}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new ApiError(502, 'MPESA_UNAVAILABLE', `M-Pesa STK push failed: ${err.message}`);
  }
  let data;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok || Number(data.ResponseCode) !== 0) {
    const detail = data.ResponseDescription || data.errorMessage || `HTTP ${res.status}`;
    throw new ApiError(502, 'STK_PUSH_FAILED', `M-Pesa STK push was rejected: ${detail}`);
  }
  return {
    checkoutRequestId: data.CheckoutRequestID || data.checkoutRequestID,
    merchantRequestId: data.MerchantRequestID || data.merchantRequestID,
    raw: data,
  };
}

/** Extract the meaningful fields from a Daraja STK callback payload. */
export function parseCallback(body) {
  const stk = body && body.Body && body.Body.stkCallback;
  if (!stk) return null;
  const checkoutRequestId = stk.CheckoutRequestID || stk.checkoutRequestID || '';
  const resultCode = Number(stk.ResultCode ?? -1);
  const resultDesc = stk.ResultDesc || '';
  let receipt = '';
  const items = (stk.CallbackMetadata && stk.CallbackMetadata.Item) || [];
  for (const item of items) {
    if (item && item.Name === 'MpesaReceiptNumber') receipt = String(item.Value || '');
  }
  return { checkoutRequestId, resultCode, resultDesc, receipt };
}

/**
 * Mark an order paid, issue its licence and send the welcome message.
 * Shared by real callbacks and the demo confirmation endpoint.
 */
export async function fulfillPaidOrder(orderId, receipt = '') {
  const database = getDb();
  const order = findOrderById(orderId);
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');

  let license = database.prepare('SELECT * FROM licenses WHERE order_id = ?').get(orderId);
  if (order.status !== 'paid') {
    database.prepare(`
      UPDATE orders SET status = 'paid', mpesa_receipt = ?, paid_at = ? WHERE id = ?
    `).run(receipt || order.mpesa_receipt || null, nowIso(), orderId);
  }
  if (!license) license = createLicenseForOrder(order);

  const client = order.client_id ? findClientById(order.client_id) : null;
  if (client) {
    try {
      await sendWelcome(client, license);
    } catch (err) {
      console.error('[mpesa] welcome message failed:', err.message);
    }
  }
  return { order: findOrderById(orderId), license };
}

/** Handle a Daraja callback. Always resolves so Daraja receives an ACK. */
export async function handleCallback(body) {
  const parsed = parseCallback(body);
  if (!parsed || !parsed.checkoutRequestId) {
    return { handled: false, message: 'Unrecognised callback payload' };
  }
  const order = findOrderByCheckoutId(parsed.checkoutRequestId);
  if (!order) return { handled: false, message: 'Unknown checkout request id' };

  if (parsed.resultCode !== 0) {
    getDb().prepare("UPDATE orders SET status = 'failed' WHERE id = ? AND status = 'pending'")
      .run(order.id);
    return { handled: true, status: 'failed', message: parsed.resultDesc || 'Payment failed' };
  }
  await fulfillPaidOrder(order.id, parsed.receipt);
  return { handled: true, status: 'paid', message: 'Payment confirmed' };
}

/** Demo-only simulation of a successful callback. */
export async function demoConfirm(orderId, receipt = '') {
  if (!isDemoMode()) {
    throw new ApiError(403, 'DEMO_MODE_DISABLED', 'Demo confirmation is only available in demo mode');
  }
  const order = findOrderById(orderId);
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
  if (order.status === 'paid') {
    const license = getDb().prepare('SELECT * FROM licenses WHERE order_id = ?').get(orderId);
    return { order, license };
  }
  return fulfillPaidOrder(orderId, receipt || `DEMO-${orderId}-${Date.now()}`);
}

/** Record an audit event for an order (used on STK initiation). */
export function recordOrderEvent(orderId, message) {
  // Order-level events are stored in events with license_id 0 for convenience.
  insertEvent(0, 'order', `Order ${orderId}: ${message}`);
}
