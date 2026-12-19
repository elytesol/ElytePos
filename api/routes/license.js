import express from 'express';
import { findLicenseByKey, getDb, insertEvent } from '../db.js';
import { nowIso, asyncHandler, sendError } from '../utils.js';

const router = express.Router();

/* Simple in-memory rate limiter for the unauthenticated POS endpoints. */
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 120;
const hits = new Map();

router.use((req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let record = hits.get(ip);
  if (!record || now - record.start >= WINDOW_MS) {
    record = { start: now, count: 0 };
    hits.set(ip, record);
  }
  record.count += 1;
  if (record.count > MAX_REQUESTS) {
    return sendError(res, 429, 'RATE_LIMITED', 'Too many licence checks. Try again shortly.');
  }
  next();
});

function checkLicense(key, machine, { heartbeat = false, appVersion = null } = {}) {
  const result = {
    valid: false,
    status: 'unknown',
    license_key: key || null,
    plan: null,
    business_type: null,
    platform: null,
    expires_at: null,
    message: '',
  };
  if (!key) {
    result.message = 'Licence key is required';
    return result;
  }
  const license = findLicenseByKey(key);
  if (!license) {
    result.message = 'Licence not found';
    return result;
  }

  result.status = license.status;
  result.plan = license.plan_name || null;
  result.business_type = license.business_type;
  result.platform = license.platform;
  result.expires_at = license.expires_at;

  const device = machine || null;
  if (device) {
    if (!license.machine_id) {
      getDb().prepare('UPDATE licenses SET machine_id = ? WHERE id = ?').run(device, license.id);
      insertEvent(license.id, 'bind', `Licence bound to machine ${device}`);
      license.machine_id = device;
    } else if (license.machine_id !== device) {
      result.message = 'Licence is registered to another computer';
      return result;
    }
  }

  if (license.status === 'suspended') {
    result.message = 'Licence is suspended';
    return result;
  }
  if (license.status === 'expired' || new Date(license.expires_at).getTime() <= Date.now()) {
    if (license.status !== 'expired') {
      getDb().prepare("UPDATE licenses SET status = 'expired' WHERE id = ?").run(license.id);
      insertEvent(license.id, 'expired', 'Licence expired');
    }
    result.status = 'expired';
    result.message = 'Licence has expired';
    return result;
  }
  if (license.status !== 'active') {
    result.message = `Licence is ${license.status}`;
    return result;
  }

  if (heartbeat) {
    getDb().prepare('UPDATE licenses SET last_check_at = ? WHERE id = ?').run(nowIso(), license.id);
    if (appVersion) {
      insertEvent(license.id, 'heartbeat', `Heartbeat from app ${appVersion}`);
    }
  }

  result.valid = true;
  result.message = 'Licence is valid';
  return result;
}

router.get('/license/verify', (req, res) => {
  const result = checkLicense(req.query.key, req.query.machine);
  return res.json({ success: true, ...result, data: result });
});

router.post('/license/heartbeat', asyncHandler(async (req, res) => {
  const { key, machine, app_version: appVersion } = req.body || {};
  const result = checkLicense(key, machine, { heartbeat: true, appVersion });
  return res.json({ success: true, ...result, data: result });
}));

export default router;
