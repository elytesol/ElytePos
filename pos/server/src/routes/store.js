import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { all, get, run, transaction, getMainBranch, syncProductStock, audit, ROOT } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, money, parseBoundary, parsePagination, today } from '../utils/http.js';
import { getSetting, getSettings } from '../utils/settings.js';
import {
  customerTrackingUrl,
  normalizeWhatsAppNumber,
  ORDER_STATUS_COPY,
  sendWhatsAppMessage,
  formatOrderConfirmationMessage,
  formatNewOrderMessage,
  formatStatusUpdateMessage
} from '../utils/whatsapp.js';

const router = Router();
export const adminRouter = Router();

export const ORDER_STATUSES = ['pending', 'processing', 'dispatched', 'delivered'];
export const PAYMENT_METHODS = ['MPESA', 'CASH_ON_DELIVERY'];

export const THEMES = [
  {
    id: 'emerald',
    name: 'Emerald Elegance',
    primary: '#065f46',
    accent: '#c9a227',
    background: '#f5faf7',
    suitableFor: ['wines-spirits', 'restaurant', 'general']
  },
  {
    id: 'sunset',
    name: 'Amber Sunset',
    primary: '#c2410c',
    accent: '#f59e0b',
    background: '#fff8f0',
    suitableFor: ['restaurant', 'mini-supermarket', 'general']
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    primary: '#1e3a8a',
    accent: '#38bdf8',
    background: '#f3f7fc',
    suitableFor: ['wines-spirits', 'pharmacy', 'general']
  },
  {
    id: 'rose',
    name: 'Rose Boutique',
    primary: '#be185d',
    accent: '#f472b6',
    background: '#fff5f8',
    suitableFor: ['boutique', 'restaurant', 'pharmacy', 'general']
  },
  {
    id: 'mono',
    name: 'Monochrome Minimal',
    primary: '#18181b',
    accent: '#71717a',
    background: '#fafafa',
    suitableFor: ['mini-supermarket', 'pharmacy', 'general']
  }
];

const ALLOWED_STORE_FIELDS = [
  'logo_url', 'business_name', 'tagline', 'about', 'address', 'phone', 'email',
  'theme', 'slider_style', 'business_type', 'mpesa_paybill', 'mpesa_till',
  'whatsapp_number', 'delivery_fee'
];

const TEXT_LIMITS = {
  logo_url: 300, business_name: 160, tagline: 240, about: 2000, address: 300,
  phone: 60, email: 160, theme: 40, slider_style: 40, business_type: 40,
  mpesa_paybill: 40, mpesa_till: 40, whatsapp_number: 40
};

function ensureStoreSettings() {
  let row = get('SELECT * FROM store_settings WHERE id = 1');
  if (!row) {
    const now = new Date().toISOString();
    run(
      `INSERT INTO store_settings (id, business_name, address, phone, updated_at)
       VALUES (1, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`,
      String(getSetting('businessName', '') || ''),
      String(getSetting('address', '') || ''),
      String(getSetting('phone', '') || ''),
      now
    );
    row = get('SELECT * FROM store_settings WHERE id = 1');
  }
  return row;
}

function publicStore(store = {}) {
  return {
    ...store,
    currency_symbol: getSetting('currencySymbol', 'KSh') || 'KSh',
    tracking_path_example: customerTrackingUrl('WEB-YYYYMMDD-0001')
  };
}

function parsePortions(product) {
  if (!product?.is_portioned) return [];
  let raw = product.portions;
  if (!raw) return [];
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return []; }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((portion) => portion && typeof portion === 'object' && portion.name)
    .map((portion) => ({
      name: String(portion.name).trim(),
      multiplier: Number.isFinite(Number(portion.multiplier)) && Number(portion.multiplier) > 0 ? Number(portion.multiplier) : 1,
      price: portion.price !== undefined && portion.price !== null && portion.price !== '' && Number.isFinite(Number(portion.price))
        ? money(Number(portion.price))
        : null
    }));
}

function priceForItem(product, portionName) {
  const basePrice = Number(product.selling_price) || 0;
  const portions = parsePortions(product);
  const requested = String(portionName || '').trim();
  if (!product.is_portioned || !portions.length) {
    if (requested) throw new AppError(`Portion "${requested}" is not available for ${product.name}`, 400, 'VALIDATION');
    return { portionName: '', unitPrice: money(basePrice) };
  }
  if (!requested) return { portionName: '', unitPrice: money(basePrice) };
  const portion = portions.find((p) => p.name.toLowerCase() === requested.toLowerCase());
  if (!portion) throw new AppError(`Invalid portion "${requested}" for ${product.name}`, 400, 'VALIDATION');
  const unitPrice = portion.price !== null ? portion.price : money(basePrice * portion.multiplier);
  return { portionName: portion.name, unitPrice: money(unitPrice) };
}

function branchStock(productId, branchId) {
  if (!branchId) return get('SELECT stock_quantity FROM products WHERE id = ?', productId)?.stock_quantity ?? 0;
  return get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', productId, branchId)?.quantity ?? 0;
}

function setBranchStock(productId, branchId, quantity) {
  const now = new Date().toISOString();
  run(
    `INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
    branchId, productId, quantity, now
  );
  return syncProductStock(productId);
}

function nextOrderNo() {
  const dateKey = today().replace(/-/g, '');
  const key = `store-order:${dateKey}`;
  run('INSERT INTO counters (key, value) VALUES (?, 0) ON CONFLICT(key) DO NOTHING', key);
  run('UPDATE counters SET value = value + 1 WHERE key = ?', key);
  const seq = get('SELECT value FROM counters WHERE key = ?', key).value;
  return `WEB-${dateKey}-${String(seq).padStart(4, '0')}`;
}

function loadOrderByNo(orderNo) {
  const order = get('SELECT * FROM store_orders WHERE order_no = ?', orderNo);
  if (!order) return null;
  return loadOrder(order.id);
}

function loadOrder(id) {
  const order = get('SELECT * FROM store_orders WHERE id = ?', id);
  if (!order) return null;
  const items = all('SELECT * FROM store_order_items WHERE order_id = ? ORDER BY id', id);
  const events = all('SELECT * FROM store_order_events WHERE order_id = ? ORDER BY created_at, id', id);
  return { ...order, items, events, latest_event: events[events.length - 1] || null };
}

/* ------------------------------- PUBLIC ------------------------------- */

router.get('/themes', (_req, res) => {
  res.json({ success: true, themes: THEMES, data: THEMES });
});

router.get('/catalog', (_req, res) => {
  const store = publicStore(ensureStoreSettings());
  const categories = all(
    `SELECT c.id, c.name, c.description, c.sort_order,
            (SELECT COUNT(*) FROM products p
             WHERE p.category_id = c.id AND p.is_active = 1 AND p.stock_quantity > 0) AS product_count
     FROM categories c
     WHERE c.is_active = 1
     ORDER BY c.sort_order, c.name`
  );
  const rows = all(
    `SELECT p.id, p.sku, p.name, p.category_id, p.unit, p.selling_price, p.stock_quantity,
            p.image_url, p.is_portioned, p.portions, p.description, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.is_active = 1 AND p.stock_quantity > 0
     ORDER BY c.sort_order, c.name, p.name`
  );
  const products = rows.map((row) => ({
    ...row,
    is_portioned: Boolean(row.is_portioned),
    portions: parsePortions(row),
    image_url: row.image_url || '',
    description: row.description || '',
    category_name: row.category_name || 'General'
  }));
  res.json({ success: true, store, categories, products, themes: THEMES });
});

router.get('/products/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const row = get(
    `SELECT p.id, p.sku, p.name, p.category_id, p.unit, p.cost_price, p.selling_price, p.stock_quantity,
            p.image_url, p.is_portioned, p.portions, p.description, c.name AS category_name
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = ? AND p.is_active = 1 AND p.stock_quantity > 0`, id
  );
  if (!row) throw new AppError('Product not found', 404, 'NOT_FOUND');
  const product = {
    ...row,
    is_portioned: Boolean(row.is_portioned),
    portions: parsePortions(row),
    image_url: row.image_url || '',
    description: row.description || '',
    category_name: row.category_name || 'General'
  };
  const related = all(
    `SELECT p.id, p.sku, p.name, p.category_id, p.unit, p.selling_price, p.stock_quantity,
            p.image_url, p.is_portioned, p.portions, p.description, c.name AS category_name
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.is_active = 1 AND p.stock_quantity > 0 AND p.id <> ? AND p.category_id = ?
     ORDER BY p.name LIMIT 6`, id, row.category_id
  ).map(r => ({ ...r, is_portioned: Boolean(r.is_portioned), portions: parsePortions(r), image_url: r.image_url || '', description: r.description || '', category_name: r.category_name || 'General' }));
  res.json({ success: true, data: product, product, related, store: publicStore(ensureStoreSettings()) });
}));

const storeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' } });

router.post('/orders/lookup', storeLimiter, asyncHandler(async (req, res) => {
  const orderNo = String(req.body?.order_no || '').trim();
  const phone = String(req.body?.phone || '').replace(/\D/g, '');
  if (!orderNo || phone.length < 8) throw new AppError('Order number and phone number are required', 400, 'VALIDATION');
  const order = loadOrderByNo(orderNo);
  if (!order || String(order.customer_phone || '').replace(/\D/g, '') !== phone) {
    throw new AppError('No matching order found for that number', 404, 'NOT_FOUND');
  }
  res.json({ success: true, order, items: order.items, events: order.events, store: publicStore(ensureStoreSettings()) });
}));

router.post('/orders', storeLimiter, asyncHandler(async (req, res) => {
  const body = req.body || {};
  const customerName = String(body.customer_name || '').trim();
  const customerPhone = String(body.customer_phone || '').trim();
  const customerAddress = String(body.customer_address || '').trim();
  const notes = String(body.notes || '').trim().slice(0, 1000);
  const paymentMethod = String(body.payment_method || 'MPESA').trim().toUpperCase();
  const paymentReference = String(body.payment_reference || '').trim().slice(0, 100);
  const rawItems = body.items;

  if (!customerName) throw new AppError('Please enter your name', 400, 'VALIDATION');
  if (customerPhone.replace(/\D/g, '').length < 9) throw new AppError('Please enter a valid phone number', 400, 'VALIDATION');
  if (!customerAddress) throw new AppError('Please enter a delivery address', 400, 'VALIDATION');
  if (!PAYMENT_METHODS.includes(paymentMethod)) throw new AppError('Invalid payment method', 400, 'VALIDATION');
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new AppError('Your cart is empty', 400, 'VALIDATION');
  if (rawItems.length > 100) throw new AppError('Too many order lines', 400, 'VALIDATION');

  const store = ensureStoreSettings();
  const grouped = new Map();
  for (const raw of rawItems) {
    const product = get('SELECT * FROM products WHERE id = ? AND is_active = 1', raw?.product_id);
    if (!product) throw new AppError(`Product ID ${raw?.product_id} is not available`, 404, 'NOT_FOUND');
    const quantity = Number(raw.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new AppError(`Invalid quantity for ${product.name}`, 400, 'VALIDATION');
    const { portionName, unitPrice } = priceForItem(product, raw.portion_name);
    const key = `${product.id}|${portionName}`;
    const existing = grouped.get(key);
    if (existing) existing.quantity = money(existing.quantity + quantity);
    else grouped.set(key, { product, portionName, unitPrice, quantity: money(quantity) });
  }
  const items = [...grouped.values()];
  const subtotal = money(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0));
  const deliveryFee = money(Math.max(0, Number(store.delivery_fee) || 0));
  const total = money(subtotal + deliveryFee);
  const mainBranch = getMainBranch();

  const created = transaction(() => {
    const now = new Date().toISOString();
    const orderNo = nextOrderNo();
    const remaining = new Map();
    for (const item of items) {
      const available = branchStock(item.product.id, mainBranch?.id);
      const used = remaining.get(item.product.id) || 0;
      if (item.quantity > available - used + 0.0001) {
        throw new AppError(`Insufficient stock for ${item.product.name}. Available: ${Math.max(0, money(available - used))}`, 409, 'INSUFFICIENT_STOCK');
      }
      remaining.set(item.product.id, used + item.quantity);
    }

    const result = run(
      `INSERT INTO store_orders
       (order_no, customer_name, customer_phone, customer_address, notes,
        subtotal, delivery_fee, total, payment_method, payment_reference, payment_status,
        status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'pending', ?, ?)`,
      orderNo, customerName, customerPhone, customerAddress, notes,
      subtotal, deliveryFee, total, paymentMethod, paymentReference, now, now
    );
    const orderId = Number(result.lastInsertRowid);

    for (const item of items) {
      const lineTotal = money(item.quantity * item.unitPrice);
      run(
        `INSERT INTO store_order_items
         (order_id, product_id, product_name, portion_name, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        orderId, item.product.id, item.product.name, item.portionName,
        item.quantity, item.unitPrice, lineTotal
      );
      const balance = mainBranch
        ? setBranchStock(item.product.id, mainBranch.id, money(branchStock(item.product.id, mainBranch.id) - item.quantity))
        : money(Math.max(0, branchStock(item.product.id, null) - item.quantity));
      if (!mainBranch) {
        run('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?', balance, now, item.product.id);
      }
      run(
        `INSERT INTO stock_movements
         (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
         VALUES (?, 'STORE_ORDER', ?, ?, ?, ?, 'Online store order', NULL, ?, ?)`,
        item.product.id, -item.quantity, balance, item.product.cost_price || 0,
        orderNo, mainBranch?.id ?? null, now
      );
    }

    run(
      'INSERT INTO store_order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)',
      orderId, 'pending', `Online order received (${paymentMethod === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'})`, now
    );
    return loadOrder(orderId);
  });

  const publicStoreInfo = publicStore(store);
  const orderSummary = {
    order_no: created.order_no,
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_address: customerAddress,
    notes,
    total,
    payment_method: paymentMethod,
    payment_reference: paymentReference,
    items: created.items
  };
  const [customerNotification, ownerNotification] = await Promise.all([
    sendWhatsAppMessage(customerPhone, formatOrderConfirmationMessage(orderSummary, publicStoreInfo)),
    store.whatsapp_number && normalizeWhatsAppNumber(store.whatsapp_number) !== normalizeWhatsAppNumber(customerPhone)
      ? sendWhatsAppMessage(store.whatsapp_number, formatNewOrderMessage(orderSummary, publicStoreInfo))
      : Promise.resolve({ sent: false, reason: 'Store WhatsApp number not configured' })
  ]);

  const response = {
    success: true,
    order_no: created.order_no,
    status: created.status,
    subtotal,
    delivery_fee: deliveryFee,
    total,
    payment_method: paymentMethod,
    whatsapp_customer: customerNotification,
    whatsapp_store: ownerNotification
  };
  if (paymentMethod === 'MPESA') {
    response.mpesa_paybill = store.mpesa_paybill || '';
    response.mpesa_till = store.mpesa_till || '';
  }
  res.status(201).json(response);
}));

router.get('/orders/lookup', storeLimiter, asyncHandler(async (req, res) => {
  const orderNo = String(req.query.order_no || '').trim();
  const phone = String(req.query.phone || '').replace(/\D/g, '');
  if (!orderNo && phone.length < 9) throw new AppError('Enter an order number or a valid phone number', 400, 'VALIDATION');
  if (orderNo) {
    const order = loadOrderByNo(orderNo);
    if (!order || (phone && String(order.customer_phone || '').replace(/\D/g, '') !== phone)) {
      throw new AppError('No matching order found', 404, 'NOT_FOUND');
    }
    return res.json({ success: true, order, items: order.items, events: order.events, store: publicStore(ensureStoreSettings()) });
  }
  const rows = all('SELECT * FROM store_orders WHERE REPLACE(customer_phone, " ", "") LIKE ? ORDER BY created_at DESC LIMIT 20', `%${phone}%`)
    .filter(row => String(row.customer_phone || '').replace(/\D/g, '') === phone);
  const orders = rows.map(row => loadOrder(row.id));
  return res.json({ success: true, data: orders, orders, store: publicStore(ensureStoreSettings()) });
}));

router.get('/orders/:orderNo', asyncHandler(async (req, res) => {
  const order = loadOrderByNo(String(req.params.orderNo || '').trim());
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');
  res.json({
    success: true,
    order,
    items: order.items,
    events: order.events,
    store: publicStore(ensureStoreSettings())
  });
}));

/* ------------------------------- ADMIN ------------------------------- */

adminRouter.use(requireAuth, requirePermission('sales.read'));

adminRouter.get('/settings', (_req, res) => {
  const store = ensureStoreSettings();
  res.json({ success: true, data: store, ...store });
});

adminRouter.put('/settings', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const updates = {};
  for (const field of ALLOWED_STORE_FIELDS) {
    if (!(field in body)) continue;
    let value = body[field];
    if (field === 'delivery_fee') {
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < 0) throw new AppError('Delivery fee must be a positive number', 400, 'VALIDATION');
      updates[field] = money(parsed);
      continue;
    }
    value = String(value ?? '').trim().slice(0, TEXT_LIMITS[field] || 200);
    if (field === 'logo_url' && value && !/^\/uploads\/[A-Za-z0-9._-]+$/.test(value)) {
      throw new AppError('Logo must be uploaded through the store setup page', 400, 'VALIDATION');
    }
    if (field === 'theme' && value && !THEMES.some((t) => t.id === value)) {
      throw new AppError('Invalid store theme', 400, 'VALIDATION');
    }
    updates[field] = value;
  }
  ensureStoreSettings();
  const fields = Object.keys(updates);
  if (fields.length) {
    const now = new Date().toISOString();
    run(
      `UPDATE store_settings SET ${fields.map((f) => `${f} = ?`).join(', ')}, updated_at = ? WHERE id = 1`,
      ...fields.map((f) => updates[f]), now
    );
    audit(req.user, 'UPDATE', 'store_settings', 1, `Changed: ${fields.join(', ')}`);
  }
  const store = ensureStoreSettings();
  res.json({ success: true, data: store, message: 'Store settings saved' });
}));

adminRouter.post('/logo', asyncHandler(async (req, res) => {
  const { filename, dataBase64 } = req.body || {};
  if (!dataBase64) throw new AppError('Please choose an image to upload', 400, 'VALIDATION');

  const base64 = String(dataBase64).replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').replace(/\s/g, '');
  if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new AppError('Invalid image data', 400, 'VALIDATION');
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) throw new AppError('Invalid image data', 400, 'VALIDATION');
  if (buffer.length > 2 * 1024 * 1024) throw new AppError('Logo must be 2MB or smaller', 400, 'VALIDATION');

  let ext = null;
  if (buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
      buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) {
    ext = 'png';
  } else if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    ext = 'jpg';
  } else if (buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    ext = 'webp';
  }
  if (!ext) throw new AppError('Only PNG, JPEG and WebP images are supported', 400, 'VALIDATION');

  const uploadsDir = path.join(ROOT, 'data', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const safeName = `logo-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  const target = path.join(uploadsDir, safeName);
  fs.writeFileSync(target, buffer);

  const previous = ensureStoreSettings().logo_url || '';
  run('UPDATE store_settings SET logo_url = ?, updated_at = ? WHERE id = 1', `/uploads/${safeName}`, new Date().toISOString());
  if (previous.startsWith('/uploads/')) {
    const oldName = path.basename(previous);
    const oldPath = path.resolve(uploadsDir, oldName);
    if (oldPath.startsWith(path.resolve(uploadsDir) + path.sep) && oldPath !== target) {
      try { fs.unlinkSync(oldPath); } catch { /* ignore cleanup failure */ }
    }
  }
  audit(req.user, 'UPLOAD', 'store_settings', 1, `Logo uploaded: ${path.basename(String(filename || safeName))}`);
  res.json({ success: true, logo_url: `/uploads/${safeName}`, data: { logo_url: `/uploads/${safeName}` } });
}));

adminRouter.get('/orders', asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query, 50, 200);
  const clauses = [];
  const params = [];
  if (req.query.status && ORDER_STATUSES.includes(String(req.query.status))) {
    clauses.push('status = ?');
    params.push(String(req.query.status));
  }
  const from = parseBoundary(req.query.from, false);
  const to = parseBoundary(req.query.to, true);
  if (from) { clauses.push('created_at >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('created_at <= ?'); params.push(to.toISOString()); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS c FROM store_orders ${where}`, ...params).c;
  const rows = all(`SELECT * FROM store_orders ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, ...params, limit, offset)
    .map((order) => loadOrder(order.id));
  res.json({ success: true, data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

adminRouter.post('/orders/:id/status', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();
  const note = String(req.body?.note || '').trim().slice(0, 500);
  if (!ORDER_STATUSES.includes(status)) throw new AppError('Invalid order status', 400, 'VALIDATION');
  const existing = get('SELECT * FROM store_orders WHERE id = ?', id);
  if (!existing) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const updated = transaction(() => {
    const now = new Date().toISOString();
    run('UPDATE store_orders SET status = ?, updated_at = ? WHERE id = ?', status, now, id);
    run(
      'INSERT INTO store_order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)',
      id, status, note || ORDER_STATUS_COPY[status].message, now
    );
    return loadOrder(id);
  });

  const store = publicStore(ensureStoreSettings());
  const message = formatStatusUpdateMessage(updated, status, note);
  const [customerNotification, ownerNotification] = await Promise.all([
    sendWhatsAppMessage(updated.customer_phone, message),
    store.whatsapp_number && normalizeWhatsAppNumber(store.whatsapp_number) !== normalizeWhatsAppNumber(updated.customer_phone)
      ? sendWhatsAppMessage(store.whatsapp_number, `Order ${updated.order_no} is now ${status}.\n${message}`)
      : Promise.resolve({ sent: false, reason: 'Store WhatsApp number not configured' })
  ]);
  audit(req.user, 'STATUS_CHANGE', 'store_orders', updated.id, `${updated.order_no} -> ${status}`);
  res.json({
    success: true,
    data: updated,
    whatsapp: { customer: customerNotification, store: ownerNotification },
    message: `${updated.order_no} marked as ${status}`
  });
}));

export default router;
