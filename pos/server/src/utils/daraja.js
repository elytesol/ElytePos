/**
 * Safaricom Daraja (M-Pesa) helper for OAuth and STK Push.
 * Credentials come from settings keys with process.env fallbacks and are
 * never logged or returned by any API response.
 */
import { getSetting } from './settings.js';
import { AppError, asBool } from './http.js';

const DARAJA_BASE = {
  sandbox: 'https://sandbox.safaricom.co.ke',
  production: 'https://api.safaricom.co.ke'
};

export const MPESA_ENVIRONMENTS = ['demo', 'sandbox', 'production'];

/** Mask a secret for display in settings screens. */
export function maskSecret(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (text.length <= 8) return '••••••••';
  return `${text.slice(0, 4)}••••${text.slice(-4)}`;
}

/** True when a value looks like a masked placeholder from the settings UI. */
export function isMaskedSecret(value) {
  const text = String(value ?? '').trim();
  return !text || text.includes('•') || text.includes('*') || text === 'REDACTED';
}

/** Normalize Kenyan phone numbers to 2547XXXXXXXX. */
export function normalizeMpesaPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  let normalized = digits;
  if (/^0[17]\d{8}$/.test(digits)) normalized = `254${digits.slice(1)}`;
  else if (/^7\d{8}$/.test(digits)) normalized = `254${digits}`;
  else if (/^254[17]\d{8}$/.test(digits)) normalized = digits;
  if (!/^2547\d{8}$/.test(normalized)) {
    throw new AppError('Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678)', 400, 'VALIDATION');
  }
  return normalized;
}

function readText(settingKey, envKey) {
  const fromSetting = getSetting(settingKey, undefined);
  if (fromSetting !== undefined && fromSetting !== null && String(fromSetting).trim() !== '') {
    return String(fromSetting).trim();
  }
  return String(process.env[envKey] ?? '').trim();
}

/** Internal credentials — used only inside this module, never returned by routes. */
function getCredentials() {
  const rawEnv = readText('mpesa_env', 'MPESA_ENV').toLowerCase();
  const env = MPESA_ENVIRONMENTS.includes(rawEnv) ? rawEnv : 'sandbox';
  return {
    consumerKey: readText('mpesa_consumer_key', 'MPESA_CONSUMER_KEY'),
    consumerSecret: readText('mpesa_consumer_secret', 'MPESA_CONSUMER_SECRET'),
    shortcode: readText('mpesa_shortcode', 'MPESA_SHORTCODE'),
    passkey: readText('mpesa_passkey', 'MPESA_PASSKEY'),
    callbackUrl: readText('mpesa_callback_url', 'MPESA_CALLBACK_URL'),
    env
  };
}

function hasCredentials(credentials) {
  if (credentials.env === 'demo') return true;
  return Boolean(
    credentials.consumerKey && credentials.consumerSecret &&
    credentials.shortcode && credentials.passkey
  );
}

/** Safe, masked M-Pesa configuration for the settings API. */
export function getMpesaConfig() {
  const credentials = getCredentials();
  const configured = hasCredentials(credentials);
  return {
    consumer_key: maskSecret(credentials.consumerKey),
    consumer_secret: maskSecret(credentials.consumerSecret),
    passkey: maskSecret(credentials.passkey),
    shortcode: credentials.shortcode,
    env: credentials.env,
    callback_url: credentials.callbackUrl,
    enabled: asBool(getSetting('mpesa_enabled', false)),
    stk_enabled: asBool(getSetting('mpesa_stk_enabled', false)),
    configured,
    has_credentials: configured
  };
}

function assertReady(credentials, { requireCallback = false } = {}) {
  if (!hasCredentials(credentials)) {
    throw new AppError('M-Pesa is not configured. Add Daraja credentials in Settings.', 409, 'MPESA_NOT_CONFIGURED');
  }
  if (credentials.env === 'demo') return;
  if (requireCallback && !credentials.callbackUrl) {
    throw new AppError('M-Pesa callback URL is not configured. Set MPESA_CALLBACK_URL or the Daraja callback URL.', 409, 'MPESA_NOT_CONFIGURED');
  }
}

function eatTimestamp(date = new Date()) {
  // Daraja timestamps are in East Africa Time (UTC+3), YYYYMMDDHHmmss.
  const eat = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return eat.toISOString().slice(0, 19).replace(/[-:T]/g, '');
}

/** Request a Daraja OAuth access token (simulated in demo mode). */
export async function requestAccessToken() {
  const credentials = getCredentials();
  assertReady(credentials);
  if (credentials.env === 'demo') return 'DEMO_ACCESS_TOKEN';

  const basic = Buffer.from(`${credentials.consumerKey}:${credentials.consumerSecret}`).toString('base64');
  let response;
  try {
    response = await fetch(`${DARAJA_BASE[credentials.env]}/oauth/v1/generate?grant_type=client_credentials`, {
      method: 'GET',
      headers: { Authorization: `Basic ${basic}` },
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    throw new AppError(`Could not reach Safaricom Daraja: ${error.message}`, 502, 'MPESA_ERROR');
  }
  let data = {};
  try { data = await response.json(); } catch { /* handled below */ }
  if (!response.ok || !data.access_token) {
    throw new AppError('M-Pesa authentication failed. Check your Daraja consumer key and secret.', 502, 'MPESA_AUTH_FAILED');
  }
  return data.access_token;
}

/**
 * Initiate an STK Push.
 * @param {{phone: string, amount: number, orderRef?: string, description?: string}} options
 */
export async function stkPush({ phone, amount, orderRef = 'ElytePOS', description = 'ElytePOS Sale' } = {}) {
  const normalizedPhone = normalizeMpesaPhone(phone);
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new AppError('M-Pesa amount must be greater than zero', 400, 'VALIDATION');
  }
  const payable = Math.max(1, Math.round(numericAmount));
  const credentials = getCredentials();
  assertReady(credentials, { requireCallback: true });
  const accountReference = String(orderRef || 'ElytePOS').slice(0, 13);
  const transactionDesc = String(description || 'ElytePOS Sale').slice(0, 13);

  if (credentials.env === 'demo') {
    const suffix = `${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    return {
      mode: 'demo',
      checkoutRequestId: `DEMO-${suffix}`,
      merchantRequestId: `DEMO-MER-${suffix}`,
      responseCode: '0',
      responseDescription: 'Success. Request accepted for processing (demo)',
      customerMessage: `Demo STK push sent to ${normalizedPhone}. Payment will auto-confirm.`,
      phone: normalizedPhone,
      amount: payable
    };
  }

  const accessToken = await requestAccessToken();
  const timestamp = eatTimestamp();
  const password = Buffer.from(`${credentials.shortcode}${credentials.passkey}${timestamp}`).toString('base64');
  const payload = {
    BusinessShortCode: credentials.shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: payable,
    PartyA: normalizedPhone,
    PartyB: credentials.shortcode,
    PhoneNumber: normalizedPhone,
    CallBackURL: credentials.callbackUrl,
    AccountReference: accountReference,
    TransactionDesc: transactionDesc
  };

  let response;
  try {
    response = await fetch(`${DARAJA_BASE[credentials.env]}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    throw new AppError(`Could not reach Safaricom Daraja: ${error.message}`, 502, 'MPESA_ERROR');
  }
  let data = {};
  try { data = await response.json(); } catch { /* handled below */ }
  if (!response.ok || String(data.ResponseCode) !== '0' || !data.CheckoutRequestID) {
    throw new AppError(
      `M-Pesa STK push failed: ${data.ResponseDescription || data.errorMessage || 'Unknown Daraja error'}`,
      502,
      'MPESA_STK_FAILED'
    );
  }
  return {
    mode: credentials.env,
    checkoutRequestId: data.CheckoutRequestID,
    merchantRequestId: data.MerchantRequestID || '',
    responseCode: String(data.ResponseCode),
    responseDescription: data.ResponseDescription || '',
    customerMessage: data.CustomerMessage || '',
    phone: normalizedPhone,
    amount: payable
  };
}

/** Build a Daraja-shaped successful callback for demo mode (auto-succeeds). */
export function buildDemoCallback({ checkoutRequestId, amount = 1, phone = '254700000000', orderRef = 'DEMO' } = {}) {
  const receipt = `DEMO${Date.now().toString().slice(-10)}`;
  return {
    Body: {
      stkCallback: {
        MerchantRequestID: `DEMO-MER-${checkoutRequestId || Date.now()}`,
        CheckoutRequestID: checkoutRequestId,
        ResultCode: 0,
        ResultDesc: 'The service request is processed successfully. (demo)',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: Number(amount) },
            { Name: 'MpesaReceiptNumber', Value: receipt },
            { Name: 'TransactionDate', Value: Number(eatTimestamp()) },
            { Name: 'PhoneNumber', Value: normalizeMpesaPhone(phone) },
            { Name: 'AccountReference', Value: String(orderRef || 'DEMO').slice(0, 13) }
          ]
        }
      }
    }
  };
}

/** Normalize a Daraja STK callback payload into a flat result object. */
export function parseStkCallback(body) {
  const callback = body?.Body?.stkCallback;
  if (!callback || typeof callback !== 'object') {
    return {
      checkoutRequestId: '',
      merchantRequestId: '',
      resultCode: -1,
      resultDesc: 'Invalid STK callback payload',
      status: 'FAILED',
      receipt: '',
      amount: null,
      phone: '',
      transactionDate: null
    };
  }
  const items = Array.isArray(callback.CallbackMetadata?.Item) ? callback.CallbackMetadata.Item : [];
  const metadata = {};
  for (const item of items) {
    if (item && item.Name) metadata[item.Name] = item.Value;
  }
  const resultCode = Number(callback.ResultCode ?? -1);
  const paid = resultCode === 0;
  return {
    checkoutRequestId: String(callback.CheckoutRequestID || ''),
    merchantRequestId: String(callback.MerchantRequestID || ''),
    resultCode,
    resultDesc: String(callback.ResultDesc || ''),
    status: paid ? 'PAID' : 'FAILED',
    receipt: paid ? String(metadata.MpesaReceiptNumber || '') : '',
    amount: metadata.Amount !== undefined ? Number(metadata.Amount) : null,
    phone: metadata.PhoneNumber ? String(metadata.PhoneNumber) : '',
    transactionDate: metadata.TransactionDate ?? null
  };
}
