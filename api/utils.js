import 'dotenv/config';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Secret used to sign JWTs. Override in production via JWT_SECRET; otherwise generated and persisted locally. */
function loadJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const dirName = path.dirname(fileURLToPath(import.meta.url));
  const dir = process.env.WEBSITE_DATA_DIR || path.resolve(dirName, '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, '.jwt-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8').trim();
}
export const JWT_SECRET = loadJwtSecret();

/** Current time as an ISO-8601 string. */
export function nowIso() {
  return new Date().toISOString();
}

/** Round to two decimal places without floating point drift. */
export function roundMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Duration (months) -> discount rate. */
export const DURATION_DISCOUNTS = { 1: 0, 3: 0.1, 6: 0.15, 12: 0.25 };
export const VALID_DURATIONS = Object.keys(DURATION_DISCOUNTS).map(Number);
export const VALID_PLATFORMS = ['windows', 'linux', 'online'];

/** amount = round(monthly_price * months * (1 - discount)) */
export function calculateAmount(monthlyPrice, months) {
  const m = Number(months);
  const discount = DURATION_DISCOUNTS[m] ?? 0;
  return roundMoney(Number(monthlyPrice) * m * (1 - discount));
}

export async function hashPassword(plain) {
  return bcrypt.hash(String(plain), 10);
}

export function hashPasswordSync(plain) {
  return bcrypt.hashSync(String(plain), 10);
}

export async function comparePassword(plain, hash) {
  if (!hash) return false;
  try {
    return await bcrypt.compare(String(plain), hash);
  } catch {
    return false;
  }
}

export function generateToken(client) {
  return jwt.sign(
    { id: client.id, role: client.role, email: client.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

/** Express middleware: require a valid Bearer token. */
export async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required');
  const payload = verifyToken(match[1].trim());
  if (!payload) return sendError(res, 401, 'INVALID_TOKEN', 'Invalid or expired token');
  const { getDb } = await import('./db.js');
  const row = getDb().prepare('SELECT id, role, email FROM clients WHERE id = ?').get(payload.id);
  if (!row) return sendError(res, 401, 'INVALID_TOKEN', 'Account no longer exists');
  req.auth = { id: row.id, role: row.role, email: row.email };
  next();
}

/** Express middleware: require an admin token. */
export function adminMiddleware(req, res, next) {
  if (!req.auth) return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required');
  if (req.auth.role !== 'admin') return sendError(res, 403, 'FORBIDDEN', 'Admin access required');
  next();
}

const TIER_CODES = {
  starter: 'STARTER',
  standard: 'STANDARD',
  pro: 'PRO',
  enterprise: 'ENTERPRISE',
};

/** ELYTE-<TIER>-XXXX-XXXX */
export function generateLicenseKey(tier) {
  const code = TIER_CODES[String(tier || 'standard').toLowerCase()] || 'STANDARD';
  const block = () => crypto.randomBytes(3).toString('hex').slice(0, 4).toUpperCase();
  return `ELYTE-${code}-${block()}-${block()}`;
}

/** Masked representation of a secret on read. */
export function maskSecret(value) {
  return value ? '********' : '';
}

/** Normalise a phone number to M-Pesa MSISDN format (2547XXXXXXXX). */
export function normalizePhone(phone) {
  if (phone === undefined || phone === null) return '';
  let s = String(phone).trim().replace(/[\s()-]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (!/^\d+$/.test(s)) return s;
  if (s.startsWith('0') && s.length === 10) return `254${s.slice(1)}`;
  if (s.startsWith('7') && s.length === 9) return `254${s}`;
  return s;
}

export function sendError(res, status, code, message, extra = {}) {
  return res.status(status).json({ success: false, message, code, ...extra });
}

export function sendSuccess(res, data, extra = {}, status = 200) {
  return res.status(status).json({ success: true, data, ...extra });
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Wrap an async handler so rejected promises reach the error middleware. */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
