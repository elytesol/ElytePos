import { Router } from 'express';
import { get, all, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination, asBool } from '../utils/http.js';
import { getSettings, setSetting } from '../utils/settings.js';
import {
  getMpesaConfig, isMaskedSecret, normalizeMpesaPhone, stkPush,
  parseStkCallback, buildDemoCallback, MPESA_ENVIRONMENTS
} from '../utils/daraja.js';
import { applyCatalogue, catalogueTypes } from '../db/catalogue.js';
import { DEFAULT_SETTINGS } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

router.get('/', requirePermission('settings.read'), (_req, res) => {
  res.json({ success: true, data: getSettings() });
});

router.put('/', requirePermission('settings.write'), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const unknown = Object.keys(body).filter(key => !(key in DEFAULT_SETTINGS));
  if (unknown.length) throw new AppError(`Unknown settings: ${unknown.join(', ')}`, 400, 'VALIDATION');

  const updated = { ...getSettings() };
  for (const [key, value] of Object.entries(body)) {
    const expectedType = typeof DEFAULT_SETTINGS[key];
    if (expectedType === 'number') {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new AppError(`${key} must be a number`, 400, 'VALIDATION');
      updated[key] = parsed;
    } else if (expectedType === 'boolean') {
      updated[key] = value === true || value === 'true' || value === 1 || value === '1';
    } else {
      updated[key] = String(value ?? '');
    }
  }
  for (const [key, value] of Object.entries(body)) setSetting(key, updated[key]);
  audit(req.user, 'UPDATE', 'settings', 'general', `Changed: ${Object.keys(body).join(', ')}`);
  res.json({ success: true, data: updated, message: 'Settings saved' });
}));

router.get('/catalogue-types', requirePermission('settings.read'), (_req, res) => {
  res.json({ success: true, data: catalogueTypes() });
});

router.post('/catalogue', requirePermission('settings.write'), asyncHandler(async (req, res) => {
  const { businessType } = req.body || {};
  if (!businessType) throw new AppError('businessType is required', 400, 'VALIDATION');
  try {
    const result = applyCatalogue(String(businessType));
    audit(req.user, 'LOAD_CATALOGUE', 'settings', businessType, `${result.created} products preloaded`);
    res.json({ success: true, message: `${result.created} ${result.label} products loaded`, data: result });
  } catch (error) {
    throw new AppError(error.message, 400, 'CATALOGUE_FAILED');
  }
}));

const MPESA_TEXT_FIELDS = {
  mpesa_consumer_key: ['consumer_key', 'mpesa_consumer_key'],
  mpesa_consumer_secret: ['consumer_secret', 'mpesa_consumer_secret'],
  mpesa_shortcode: ['shortcode', 'mpesa_shortcode'],
  mpesa_passkey: ['passkey', 'mpesa_passkey'],
  mpesa_env: ['env', 'mpesa_env']
};
const MPESA_BOOL_FIELDS = {
  mpesa_enabled: ['enabled', 'mpesa_enabled'],
  mpesa_stk_enabled: ['stk_enabled', 'mpesa_stk_enabled']
};
const MPESA_SECRET_KEYS = new Set(['mpesa_consumer_key', 'mpesa_consumer_secret', 'mpesa_passkey']);

function pickField(body, aliases) {
  for (const alias of aliases) {
    if (body[alias] !== undefined) return body[alias];
  }
  return undefined;
}

router.get('/mpesa', requirePermission('settings.read'), (_req, res) => {
  res.json({ success: true, data: getMpesaConfig() });
});

router.put('/mpesa', requirePermission('settings.write'), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const changes = {};

  for (const [key, aliases] of Object.entries(MPESA_TEXT_FIELDS)) {
    const value = pickField(body, aliases);
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    // Never overwrite a stored secret with a masked placeholder or an empty field.
    if (MPESA_SECRET_KEYS.has(key) && isMaskedSecret(text)) continue;
    if (key === 'mpesa_env') {
      const env = text.toLowerCase();
      if (!MPESA_ENVIRONMENTS.includes(env)) {
        throw new AppError('env must be demo, sandbox or production', 400, 'VALIDATION');
      }
      changes[key] = env;
      continue;
    }
    if (key === 'mpesa_shortcode' && text && !/^\d+$/.test(text)) {
      throw new AppError('shortcode must contain digits only', 400, 'VALIDATION');
    }
    if (text.length > 500) throw new AppError(`${key} is too long`, 400, 'VALIDATION');
    changes[key] = text;
  }

  for (const [key, aliases] of Object.entries(MPESA_BOOL_FIELDS)) {
    const value = pickField(body, aliases);
    if (value === undefined || value === null) continue;
    changes[key] = asBool(value) ? 1 : 0;
  }

  for (const [key, value] of Object.entries(changes)) setSetting(key, value);
  if (Object.keys(changes).length) {
    audit(req.user, 'UPDATE', 'settings', 'mpesa', `Changed: ${Object.keys(changes).join(', ')}`);
  }
  res.json({ success: true, data: getMpesaConfig(), message: 'M-Pesa settings saved' });
}));

router.post('/mpesa/test', requirePermission('settings.write'), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const phone = normalizeMpesaPhone(body.phone);
  const amount = body.amount === undefined || body.amount === null || body.amount === '' ? 1 : Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 70000) {
    throw new AppError('Test amount must be between 1 and 70000 KSh', 400, 'VALIDATION');
  }
  const config = getMpesaConfig();
  if (!config.configured) {
    throw new AppError('M-Pesa is not configured. Add Daraja credentials first.', 409, 'MPESA_NOT_CONFIGURED');
  }
  const orderRef = `TEST-${Date.now().toString().slice(-8)}`;
  const result = await stkPush({ phone, amount, orderRef, description: 'ElytePOS Test' });
  if (result.mode === 'demo') {
    const callback = parseStkCallback(buildDemoCallback({
      checkoutRequestId: result.checkoutRequestId,
      amount: result.amount,
      phone,
      orderRef
    }));
    res.json({ success: true, message: 'Demo STK push simulated and auto-confirmed', data: { ...result, callback } });
    return;
  }
  res.json({ success: true, message: 'Test STK push sent. Approve the prompt on the phone.', data: result });
}));

router.get('/audit', requirePermission('users.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const total = get('SELECT COUNT(*) AS c FROM audit_log').c;
  const rows = all('SELECT * FROM audit_log ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?', limit, offset);
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

export default router;
