import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { seed } from './seed.js';
import { nowIso, generateLicenseKey } from './utils.js';

let db = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  company TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'client',
  mpesa_paybill TEXT,
  mpesa_till TEXT,
  mpesa_shortcode TEXT,
  mpesa_passkey TEXT,
  mpesa_consumer_key TEXT,
  mpesa_consumer_secret TEXT,
  mpesa_env TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS business_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  tier TEXT NOT NULL UNIQUE,
  monthly_price REAL NOT NULL,
  description TEXT,
  features TEXT NOT NULL DEFAULT '[]',
  max_users INTEGER NOT NULL DEFAULT 0,
  max_branches INTEGER NOT NULL DEFAULT 0,
  supported_platforms TEXT NOT NULL DEFAULT '[]',
  popular INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER,
  plan_id INTEGER NOT NULL,
  business_type TEXT NOT NULL,
  platform TEXT NOT NULL,
  duration_months INTEGER NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  phone TEXT,
  mpesa_receipt TEXT,
  checkout_request_id TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS licenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER,
  order_id INTEGER,
  license_key TEXT NOT NULL UNIQUE,
  plan_id INTEGER NOT NULL,
  business_type TEXT NOT NULL,
  platform TEXT NOT NULL,
  duration_months INTEGER NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  starts_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  machine_id TEXT,
  last_check_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hosted_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_id INTEGER NOT NULL,
  email TEXT NOT NULL,
  password TEXT NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  message TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (license_id, type)
);

CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL,
  label TEXT,
  prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_orders_client ON orders(client_id);
CREATE INDEX IF NOT EXISTS idx_orders_checkout ON orders(checkout_request_id);
CREATE INDEX IF NOT EXISTS idx_licenses_client ON licenses(client_id);
CREATE INDEX IF NOT EXISTS idx_licenses_key ON licenses(license_key);
CREATE INDEX IF NOT EXISTS idx_events_license ON events(license_id);
`;

/** Open (or create) the SQLite database and ensure schema + seed data exist. */
export function initDb(options = {}) {
  const dataDir = options.dataDir || process.env.WEBSITE_DATA_DIR || path.join(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'website.db');
  db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  seed(db);
  return db;
}

/** Lazily initialise and return the shared database handle. */
export function getDb() {
  if (!db) initDb();
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

export { seed };

/* ----------------------------- row mappers ----------------------------- */

export function clientToApi(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? null,
    company: row.company ?? null,
    role: row.role,
    created_at: row.created_at,
  };
}

export function planToApi(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    tier: row.tier,
    monthly_price: row.monthly_price,
    description: row.description ?? '',
    features: safeParse(row.features, []),
    max_users: row.max_users,
    max_branches: row.max_branches,
    supported_platforms: safeParse(row.supported_platforms, []),
    popular: Boolean(row.popular),
  };
}

export function licenseToApi(row) {
  if (!row) return null;
  return {
    id: row.id,
    license_key: row.license_key,
    plan_id: row.plan_id,
    plan_name: row.plan_name ?? null,
    business_type: row.business_type,
    platform: row.platform,
    duration_months: row.duration_months,
    amount: row.amount,
    status: row.status,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    machine_id: row.machine_id ?? null,
    last_check_at: row.last_check_at ?? null,
    created_at: row.created_at,
  };
}

export function orderToApi(row) {
  if (!row) return null;
  return {
    id: row.id,
    plan_id: row.plan_id,
    business_type: row.business_type,
    platform: row.platform,
    duration_months: row.duration_months,
    amount: row.amount,
    status: row.status,
    phone: row.phone ?? null,
    mpesa_receipt: row.mpesa_receipt ?? null,
    checkout_request_id: row.checkout_request_id ?? null,
    created_at: row.created_at,
    paid_at: row.paid_at ?? null,
  };
}

function safeParse(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

/* ------------------------------ queries -------------------------------- */

function hasValue(value) {
  return value !== undefined && value !== null && value !== '';
}

export function findClientByEmail(email) {
  if (!hasValue(email)) return undefined;
  return getDb().prepare('SELECT * FROM clients WHERE email = ?').get(email);
}

export function findClientById(id) {
  if (!hasValue(id) || Number.isNaN(Number(id))) return undefined;
  return getDb().prepare('SELECT * FROM clients WHERE id = ?').get(id);
}

export function findPlanById(id) {
  if (!hasValue(id) || Number.isNaN(Number(id))) return undefined;
  return getDb().prepare('SELECT * FROM plans WHERE id = ?').get(id);
}

export function findOrderById(id) {
  if (!hasValue(id) || Number.isNaN(Number(id))) return undefined;
  return getDb().prepare('SELECT * FROM orders WHERE id = ?').get(id);
}

export function findOrderByCheckoutId(id) {
  if (!hasValue(id)) return undefined;
  return getDb().prepare('SELECT * FROM orders WHERE checkout_request_id = ?').get(id);
}

export function findLicenseByKey(key) {
  if (!hasValue(key)) return undefined;
  return getDb().prepare(`
    SELECT l.*, p.name AS plan_name
    FROM licenses l LEFT JOIN plans p ON p.id = l.plan_id
    WHERE l.license_key = ?
  `).get(key);
}

export function insertEvent(licenseId, type, message) {
  getDb().prepare('INSERT INTO events (license_id, type, message, created_at) VALUES (?, ?, ?, ?)')
    .run(licenseId, type, message || '', nowIso());
}

/** Create the licence for a paid order (idempotent per order). */
export function createLicenseForOrder(order) {
  const database = getDb();
  const existing = database.prepare('SELECT * FROM licenses WHERE order_id = ?').get(order.id);
  if (existing) return existing;

  const plan = findPlanById(order.plan_id);
  let licenseKey;
  do {
    licenseKey = generateLicenseKey(plan ? plan.tier : 'standard');
  } while (database.prepare('SELECT 1 FROM licenses WHERE license_key = ?').get(licenseKey));

  const startsAt = nowIso();
  const expiresAt = new Date(Date.now() + Number(order.duration_months) * 30 * 24 * 60 * 60 * 1000).toISOString();
  const licenseId = Number(database.prepare(`
    INSERT INTO licenses
      (client_id, order_id, license_key, plan_id, business_type, platform, duration_months, amount, status, starts_at, expires_at, machine_id, last_check_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, NULL, ?)
  `).run(
    order.client_id ?? null,
    order.id,
    licenseKey,
    order.plan_id,
    order.business_type,
    order.platform,
    order.duration_months,
    order.amount,
    startsAt,
    expiresAt,
    startsAt
  ).lastInsertRowid);

  insertEvent(licenseId, 'created', 'Licence issued after successful payment');

  if (order.platform === 'online') {
    const client = order.client_id ? findClientById(order.client_id) : null;
    const email = client?.email || `pos-${order.id}@elytepos.cloud`;
    const password = crypto.randomBytes(9).toString('base64url').slice(0, 12);
    const url = process.env.HOSTED_POS_URL || 'https://pos.elytesol.com';
    database.prepare(`
      INSERT INTO hosted_accounts (license_id, email, password, url, created_at) VALUES (?, ?, ?, ?, ?)
    `).run(licenseId, email, password, url, nowIso());
    insertEvent(licenseId, 'hosted_account', `Hosted login created for ${email}`);
  }
  return database.prepare('SELECT * FROM licenses WHERE id = ?').get(licenseId);
}

export function getHostedAccount(licenseId) {
  return getDb().prepare('SELECT email, password, url, created_at FROM hosted_accounts WHERE license_id = ?').get(licenseId) || null;
}
