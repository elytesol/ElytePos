import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedDatabase } from './seed.js';
import { PERMISSIONS, DEFAULT_ROLES, DEFAULT_SETTINGS } from '../config/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

let db = null;

export function getDb() {
  if (!db) throw new Error('Database has not been initialised. Call initDatabase() first.');
  return db;
}

export function initDatabase({ dataDir, skipSeed = false } = {}) {
  if (db) return db;

  const dir = dataDir || process.env.ELYTEPOS_DATA_DIR || path.join(ROOT, 'data');
  fs.mkdirSync(dir, { recursive: true });
  const dbPath = path.join(dir, 'elytepos.db');

  db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA busy_timeout = 5000');

  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  migrate();

  if (!skipSeed) {
    const now = new Date().toISOString();
    const seeded = seedDatabase({ run, get, all, now });
    if (seeded) console.log(`[ElytePOS] Database seeded with Kenyan products at ${dbPath}`);
  }
  syncAllProductStock();
  run(`INSERT INTO store_settings (id, business_name, tagline, about, address, phone, email, theme, slider_style, business_type, whatsapp_number, delivery_fee, updated_at)
       SELECT 1, COALESCE((SELECT value FROM settings WHERE key='businessName'), 'TenWi Boutique'),
              'Curated fashion, accessories and little luxuries — delivered to your door', '', '', '', '',
              'rose', 'boutique', 'boutique', '', 300, ?
       WHERE NOT EXISTS (SELECT 1 FROM store_settings WHERE id = 1)`, new Date().toISOString());
  console.log(`[ElytePOS] Database ready at ${dbPath}`);
  return db;
}

function columnExists(table, column) {
  return all(`PRAGMA table_info(${table})`).some(row => row.name === column);
}

function migrate() {
  const now = new Date().toISOString();
  const isFresh = get('SELECT COUNT(*) AS c FROM roles').c === 0;

  const newColumns = [
    ['users', 'branch_id', 'INTEGER REFERENCES branches(id)'],
    ['sales', 'branch_id', 'INTEGER REFERENCES branches(id)'],
    ['stock_movements', 'branch_id', 'INTEGER REFERENCES branches(id)'],
    ['stock_movements', 'to_branch_id', 'INTEGER REFERENCES branches(id)'],
    ['sales', 'is_credit', 'INTEGER NOT NULL DEFAULT 0'],
    ['sales', 'amount_paid', 'REAL NOT NULL DEFAULT 0'],
    ['sales', 'credit_balance', 'REAL NOT NULL DEFAULT 0'],
    ['sales', 'payment_status', "TEXT NOT NULL DEFAULT 'PAID'"],
    ['sales', 'credit_note', "TEXT NOT NULL DEFAULT ''"],
    ['sales', 'mpesa_checkout_id', "TEXT NOT NULL DEFAULT ''"],
    ['sales', 'mpesa_receipt', "TEXT NOT NULL DEFAULT ''"],
    ['sales', 'mpesa_status', "TEXT NOT NULL DEFAULT 'NONE'"],
    ['products', 'image_url', "TEXT NOT NULL DEFAULT ''"],
    ['products', 'is_portioned', 'INTEGER NOT NULL DEFAULT 0'],
    ['products', 'portions', "TEXT NOT NULL DEFAULT '[]'"]
  ];
  for (const [table, column, definition] of newColumns) {
    if (!columnExists(table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }

  run(`INSERT INTO branches (name, code, is_main, address, phone, is_active, created_at, updated_at)
       SELECT 'Main Branch', 'MAIN', 1, '', '', 1, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM branches)`, now, now);

  if (!isFresh) {
    if (!get("SELECT id FROM roles WHERE name = 'superuser'")) {
      if (get("SELECT id FROM roles WHERE name = 'admin'")) {
        run("UPDATE roles SET name = 'superuser', description = ?, permissions = ?, updated_at = ? WHERE name = 'admin'",
          'Highest level. Manages all accounts, branches and settings across every branch.',
          JSON.stringify(PERMISSIONS), now);
      }
    }
    if (!get("SELECT id FROM roles WHERE name = 'administrator'")) {
      run(`INSERT INTO roles (name, description, permissions, is_system, created_at, updated_at)
           VALUES ('administrator', ?, ?, 1, ?, ?)`,
        'Manages user accounts and operations from the main branch, across all branches.',
        JSON.stringify(PERMISSIONS), now, now);
    }
  }

  // Merge any newly introduced permissions/settings into existing roles & settings
  if (!isFresh) {
    for (const role of DEFAULT_ROLES) {
      const existing = get('SELECT id, permissions FROM roles WHERE name = ?', role.name);
      if (!existing) continue;
      let held = [];
      try { held = JSON.parse(existing.permissions || '[]'); } catch { held = []; }
      const merged = [...new Set([...held, ...role.permissions])];
      if (merged.length !== held.length) {
        run('UPDATE roles SET permissions = ?, updated_at = ? WHERE id = ?', JSON.stringify(merged), now, existing.id);
      }
    }
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      run('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING',
        key, JSON.stringify(value), now);
    }
  }

  const main = get('SELECT id FROM branches WHERE is_main = 1');
  if (main) {
    run('UPDATE users SET branch_id = ? WHERE branch_id IS NULL', main.id);
    run('UPDATE sales SET branch_id = ? WHERE branch_id IS NULL', main.id);
    run('UPDATE stock_movements SET branch_id = ? WHERE branch_id IS NULL', main.id);
    for (const product of all('SELECT id, stock_quantity FROM products')) {
      run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(branch_id, product_id) DO NOTHING`, main.id, product.id, product.stock_quantity || 0, now);
    }
  }
}

export function syncProductStock(productId) {
  const row = get('SELECT COALESCE(SUM(quantity), 0) AS total FROM branch_stock WHERE product_id = ?', productId);
  run('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?', row.total, new Date().toISOString(), productId);
  return row.total;
}

export function syncAllProductStock() {
  run(`UPDATE products SET stock_quantity = COALESCE(
         (SELECT SUM(quantity) FROM branch_stock WHERE branch_stock.product_id = products.id), 0)`);
}

export function getMainBranch() {
  return get('SELECT * FROM branches WHERE is_main = 1 LIMIT 1');
}

export function getBranch(id) {
  return get('SELECT * FROM branches WHERE id = ?', id);
}

export function all(sql, ...params) {
  return getDb().prepare(sql).all(...params);
}

export function get(sql, ...params) {
  return getDb().prepare(sql).get(...params);
}

export function run(sql, ...params) {
  return getDb().prepare(sql).run(...params);
}

export function transaction(fn) {
  const database = getDb();
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    try { database.exec('ROLLBACK'); } catch { /* ignore rollback failure */ }
    throw error;
  }
}

export function audit(user, action, entity, entityId = '', details = '') {
  const now = new Date().toISOString();
  try {
    run(
      'INSERT INTO audit_log (user_id, username, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      user?.id ?? null,
      user?.username ?? 'system',
      action,
      entity,
      String(entityId ?? ''),
      typeof details === 'string' ? details : JSON.stringify(details),
      now
    );
  } catch (error) {
    console.warn('[ElytePOS] Failed to write audit log:', error.message);
  }
}

export function nextInvoiceNumber(prefix = 'POS') {
  const now = new Date();
  const dateKey = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const key = `invoice:${dateKey}`;
  get('INSERT INTO counters (key, value) VALUES (?, 0) ON CONFLICT(key) DO NOTHING', key);
  run('UPDATE counters SET value = value + 1 WHERE key = ?', key);
  const seq = get('SELECT value FROM counters WHERE key = ?', key).value;
  return `${prefix}-${dateKey}-${String(seq).padStart(4, '0')}`;
}

export function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

export { ROOT };
