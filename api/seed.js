import 'dotenv/config';
import { nowIso, hashPasswordSync, generateLicenseKey } from './utils.js';

/** The 11 supported business types from the API contract. */
export const BUSINESS_TYPES = [
  { slug: 'mini-supermarket', name: 'Mini Supermarket', description: 'Small grocery and convenience stores', icon: '🛒' },
  { slug: 'hardware', name: 'Hardware Store', description: 'Tools, building materials and hardware', icon: '🔧' },
  { slug: 'cosmetics', name: 'Cosmetics & Beauty', description: 'Beauty products and salons', icon: '💄' },
  { slug: 'pharmacy', name: 'Pharmacy', description: 'Pharmaceuticals and health products', icon: '💊' },
  { slug: 'wines-spirits', name: 'Wines & Spirits', description: 'Beverages and liquor retail', icon: '🍷' },
  { slug: 'phone-electronics', name: 'Phone & Electronics', description: 'Mobile phones and electronics', icon: '📱' },
  { slug: 'auto-spare-parts', name: 'Auto Spare Parts', description: 'Vehicle parts and accessories', icon: '🚗' },
  { slug: 'agro-vet', name: 'Agro Vet', description: 'Agricultural and veterinary supplies', icon: '🌾' },
  { slug: 'clothing-shoes', name: 'Clothing & Shoes', description: 'Fashion, apparel and footwear', icon: '👕' },
  { slug: 'stationery-bookshop', name: 'Stationery & Bookshop', description: 'Books, stationery and office supplies', icon: '📚' },
  { slug: 'general-other', name: 'General & Other', description: 'Any other line of business', icon: '🏪' },
];

/** The four subscription plans from the API contract. */
export const PLANS = [
  {
    name: 'Starter',
    tier: 'starter',
    monthly_price: 2500,
    description: 'Everything a small shop needs to start selling.',
    features: ['POS checkout', 'Inventory management', 'Daily sales reports', '1 user', '1 branch'],
    max_users: 3,
    max_branches: 1,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: 0,
  },
  {
    name: 'Standard',
    tier: 'standard',
    monthly_price: 5000,
    description: 'More power for growing businesses.',
    features: ['Everything in Starter', 'Multiple users', 'Customer accounts', 'Receipt printing', '3 branches'],
    max_users: 10,
    max_branches: 3,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: 1,
  },
  {
    name: 'Pro',
    tier: 'pro',
    monthly_price: 9500,
    description: 'Advanced tools for busy retail operations.',
    features: ['Everything in Standard', 'Advanced reporting', 'Supplier management', 'Offline sync', '10 branches'],
    max_users: 25,
    max_branches: 10,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: 0,
  },
  {
    name: 'Enterprise',
    tier: 'enterprise',
    monthly_price: 18000,
    description: 'Unlimited scale with priority support.',
    features: ['Everything in Pro', 'Unlimited branches', 'API access', 'Custom integrations', 'Priority support'],
    max_users: 100,
    max_branches: 50,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: 0,
  },
];

function count(db, table) {
  return Number(db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c);
}

function uniqueLicenseKey(db, tier) {
  let key;
  do {
    key = generateLicenseKey(tier);
  } while (db.prepare('SELECT 1 FROM licenses WHERE license_key = ?').get(key));
  return key;
}

/**
 * Seed reference data and demo accounts. Safe to call repeatedly: each insert
 * is guarded so existing user data is never overwritten.
 */
export function seed(db) {
  const now = nowIso();

  if (count(db, 'business_types') === 0) {
    const insert = db.prepare(
      'INSERT INTO business_types (slug, name, description, icon) VALUES (?, ?, ?, ?)'
    );
    for (const b of BUSINESS_TYPES) insert.run(b.slug, b.name, b.description, b.icon);
  }

  if (count(db, 'plans') === 0) {
    const insert = db.prepare(`
      INSERT INTO plans
        (name, tier, monthly_price, description, features, max_users, max_branches, supported_platforms, popular, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of PLANS) {
      insert.run(
        p.name,
        p.tier,
        p.monthly_price,
        p.description,
        JSON.stringify(p.features),
        p.max_users,
        p.max_branches,
        JSON.stringify(p.supported_platforms),
        p.popular,
        now
      );
    }
  }

  // Admin account.
  if (!db.prepare('SELECT 1 FROM clients WHERE email = ?').get('admin@elytepos.com')) {
    db.prepare(`
      INSERT INTO clients (name, email, phone, company, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, ?, 'admin', ?)
    `).run('ElytePOS Admin', 'admin@elytepos.com', '254700000000', 'ElytePOS',
      hashPasswordSync('admin123'), now);
  }

  // Demo client with one paid order and one active licence for UI preview.
  if (!db.prepare('SELECT 1 FROM clients WHERE email = ?').get('client@example.com')) {
    db.prepare(`
      INSERT INTO clients (name, email, phone, company, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, ?, 'client', ?)
    `).run('Demo Client', 'client@example.com', '254712345678', 'Demo Shop',
      hashPasswordSync('client123'), now);
  }
  const demo = db.prepare('SELECT * FROM clients WHERE email = ?').get('client@example.com');
  const paidCount = Number(db.prepare(
    "SELECT COUNT(*) AS c FROM orders WHERE client_id = ? AND status = 'paid'"
  ).get(demo.id).c);
  if (paidCount === 0) {
    const plan = db.prepare("SELECT * FROM plans WHERE tier = 'standard'").get();
    const insertOrder = db.prepare(`
      INSERT INTO orders
        (client_id, plan_id, business_type, platform, duration_months, amount, status, phone, mpesa_receipt, checkout_request_id, created_at, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?)
    `);
    const orderId = Number(insertOrder.run(
      demo.id, plan.id, 'mini-supermarket', 'windows', 1, plan.monthly_price,
      demo.phone, 'DEMO-RECEIPT', `demo-seed-${Date.now()}`, now, now
    ).lastInsertRowid);

    const key = uniqueLicenseKey(db, plan.tier);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const licenseId = Number(db.prepare(`
      INSERT INTO licenses
        (client_id, order_id, license_key, plan_id, business_type, platform, duration_months, amount, status, starts_at, expires_at, machine_id, last_check_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, NULL, ?)
    `).run(demo.id, orderId, key, plan.id, 'mini-supermarket', 'windows', 1, plan.monthly_price, now, expiresAt, now).lastInsertRowid);
    db.prepare('INSERT INTO events (license_id, type, message, created_at) VALUES (?, ?, ?, ?)')
      .run(licenseId, 'created', 'Demo licence created', now);
  }
}
