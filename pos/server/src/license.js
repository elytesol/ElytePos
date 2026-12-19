import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { get, run, ROOT } from './db/database.js';

const LICENSE_API = process.env.ELYTEPOS_LICENSE_API || 'https://elytesol.com/api';
const CHECK_INTERVAL = Number(process.env.ELYTEPOS_LICENSE_CHECK_MS || 6 * 60 * 60 * 1000);
const GRACE_HOURS = Number(process.env.ELYTEPOS_LICENSE_GRACE_HOURS || 72);
const ENFORCE = ['1', 'true', 'yes'].includes(String(process.env.ELYTEPOS_ENFORCE_LICENSE || 'false').toLowerCase());

let state = {
  valid: false,
  status: 'unlicensed',
  plan: null,
  businessType: null,
  platform: null,
  expiresAt: null,
  message: 'No licence key configured',
  lastCheck: null,
  enforced: ENFORCE
};

function readConfig() {
  if (process.env.ELYTEPOS_LICENSE_KEY) return process.env.ELYTEPOS_LICENSE_KEY.trim();
  try {
    const file = path.join(process.env.ELYTEPOS_DATA_DIR || path.join(ROOT, 'data'), 'license.json');
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      return String(parsed.licenseKey || parsed.key || '').trim();
    }
  } catch { /* ignore */ }
  return '';
}

export function machineId() {
  const raw = `${os.hostname()}|${os.platform()}|${os.arch()}|${os.networkInterfaces().eth0?.[0]?.mac || os.userInfo().username}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

export function getLicenseState() {
  return { ...state, keyConfigured: Boolean(readConfig()), machineId: machineId() };
}

export async function checkLicense() {
  const key = readConfig();
  if (!key) {
    state = { ...state, valid: false, status: 'unlicensed', message: 'No licence key configured — add one in Settings', lastCheck: new Date().toISOString() };
    return state;
  }

  try {
    const url = `${LICENSE_API.replace(/\/$/, '')}/license/verify?key=${encodeURIComponent(key)}&machine=${encodeURIComponent(machineId())}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let response;
    try {
      response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) throw new Error(`Licence service returned ${response.status}`);
    const payload = await response.json();
    state = {
      valid: Boolean(payload.valid),
      status: payload.status || (payload.valid ? 'active' : 'invalid'),
      plan: payload.plan || null,
      businessType: payload.business_type || null,
      platform: payload.platform || null,
      expiresAt: payload.expires_at || null,
      message: payload.message || (payload.valid ? 'Licence active' : 'Licence is not valid'),
      lastCheck: new Date().toISOString(),
      enforced: ENFORCE,
      keyConfigured: true
    };

    try {
      run(`INSERT INTO settings (key, value, updated_at) VALUES ('license_status', ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        JSON.stringify({ status: state.status, valid: state.valid, expiresAt: state.expiresAt, checked: state.lastCheck }),
        new Date().toISOString());
    } catch { /* non-fatal */ }
    return state;
  } catch (error) {
    // Offline grace: keep a previously valid licence active for a bounded period.
    const previous = state;
    const last = previous.lastCheck ? new Date(previous.lastCheck).getTime() : 0;
    const withinGrace = previous.valid && Date.now() - last < GRACE_HOURS * 60 * 60 * 1000;
    state = {
      ...previous,
      valid: withinGrace,
      status: withinGrace ? 'grace' : 'offline',
      message: withinGrace
        ? `Licence service unreachable — grace period active (${error.message})`
        : `Licence service unreachable: ${error.message}`,
      lastCheck: previous.lastCheck
    };
    return state;
  }
}

export function requireLicense(req, res, next) {
  if (!ENFORCE || state.valid) return next();
  return res.status(403).json({
    success: false,
    code: 'LICENSE_INACTIVE',
    message: `ElytePOS is suspended: ${state.message}. Contact Elytesol Tech on 0729161741 to restore your licence.`
  });
}

export function startLicenseMonitor() {
  checkLicense().catch(() => {});
  const timer = setInterval(() => { checkLicense().catch(() => {}); }, CHECK_INTERVAL);
  timer.unref?.();
  return timer;
}
