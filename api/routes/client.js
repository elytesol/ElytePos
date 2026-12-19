import express from 'express';
import crypto from 'node:crypto';
import {
  getDb, findClientById, licenseToApi, orderToApi, getHostedAccount,
} from '../db.js';
import { getCredentials } from '../mpesa.js';
import {
  authMiddleware, maskSecret, asyncHandler, sendError, sendSuccess, nowIso,
} from '../utils.js';

const router = express.Router();

router.get('/client/licenses', authMiddleware, (req, res) => {
  const rows = getDb().prepare(`
    SELECT l.*, p.name AS plan_name FROM licenses l
    LEFT JOIN plans p ON p.id = l.plan_id
    WHERE l.client_id = ? ORDER BY l.id DESC
  `).all(req.auth.id);
  return sendSuccess(res, rows.map(licenseToApi));
});

router.get('/client/licenses/:id/hosted', authMiddleware, (req, res) => {
  const license = getDb().prepare('SELECT * FROM licenses WHERE id = ? AND client_id = ?')
    .get(req.params.id, req.auth.id);
  if (!license) return sendError(res, 404, 'LICENSE_NOT_FOUND', 'Licence not found');
  if (license.platform !== 'online') return sendError(res, 404, 'NOT_HOSTED', 'This licence is not for online hosting');
  return sendSuccess(res, getHostedAccount(license.id));
});

router.get('/client/orders', authMiddleware, (req, res) => {
  const rows = getDb().prepare('SELECT * FROM orders WHERE client_id = ? ORDER BY id DESC')
    .all(req.auth.id);
  return sendSuccess(res, rows.map(orderToApi));
});

function mpesaView(client) {
  const creds = getCredentials(client);
  return {
    paybill: creds.paybill,
    till: creds.till,
    shortcode: creds.shortcode,
    passkey: maskSecret(client.mpesa_passkey || ''),
    consumer_key: maskSecret(client.mpesa_consumer_key || ''),
    consumer_secret: maskSecret(client.mpesa_consumer_secret || ''),
    env: creds.env,
    configured: Boolean(creds.shortcode && creds.passkey && creds.consumer_key && creds.consumer_secret),
  };
}

router.get('/client/mpesa', authMiddleware, (req, res) => {
  const client = findClientById(req.auth.id);
  if (!client) return sendError(res, 401, 'INVALID_TOKEN', 'Account no longer exists');
  return sendSuccess(res, mpesaView(client));
});

router.put('/client/mpesa', authMiddleware, (req, res) => {
  const client = findClientById(req.auth.id);
  if (!client) return sendError(res, 401, 'INVALID_TOKEN', 'Account no longer exists');
  const fields = ['paybill', 'till', 'shortcode', 'passkey', 'consumer_key', 'consumer_secret', 'env'];
  const set = [];
  const values = [];
  for (const field of fields) {
    if (!(field in (req.body || {}))) continue;
    let value = req.body[field];
    // Never overwrite a stored secret with the masked placeholder.
    if (typeof value === 'string' && value === '********') continue;
    set.push(`mpesa_${field} = ?`);
    values.push(value === undefined || value === null ? null : String(value));
  }
  if (set.length) {
    values.push(client.id);
    getDb().prepare(`UPDATE clients SET ${set.join(', ')} WHERE id = ?`).run(...values);
  }
  const updated = findClientById(client.id);
  return sendSuccess(res, mpesaView(updated), { message: 'M-Pesa settings saved' });
});

router.get('/client/api-keys', authMiddleware, (req, res) => {
  const rows = getDb().prepare(`
    SELECT id, prefix, created_at, last_used_at FROM api_keys
    WHERE client_id = ? ORDER BY id DESC
  `).all(req.auth.id);
  return sendSuccess(res, rows);
});

router.post('/client/api-keys', authMiddleware, asyncHandler(async (req, res) => {
  const label = (req.body && req.body.label) || null;
  const key = `ely_live_${crypto.randomBytes(24).toString('hex')}`;
  const prefix = key.slice(0, 20);
  const id = Number(getDb().prepare(`
    INSERT INTO api_keys (client_id, label, prefix, key_hash, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    req.auth.id,
    label,
    prefix,
    crypto.createHash('sha256').update(key).digest('hex'),
    nowIso()
  ).lastInsertRowid);
  return sendSuccess(res, { id, key, prefix }, { message: 'API key created. Store it now — it is shown once.' }, 201);
}));

export default router;
