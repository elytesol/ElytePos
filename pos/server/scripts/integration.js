import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir = path.join(os.tmpdir(), `elytepos-integration-${Date.now()}`);
fs.mkdirSync(dataDir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dataDir;

const { startServer } = await import('../src/index.js');
const { closeDatabase, get } = await import('../src/db/database.js');
const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;
let token;
let checks = 0;

async function call(endpoint, { method = 'GET', body, auth = true } = {}) {
  const response = await fetch(base + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${endpoint} -> ${response.status}: ${JSON.stringify(json)}`);
  return json;
}

function check(label, condition) {
  checks++;
  if (!condition) throw new Error(`Check failed: ${label}`);
  console.log(`  ok  ${label}`);
}

try {
  token = (await call('/auth/login', { method: 'POST', auth: false, body: { username: 'admin', password: 'admin123' } })).token;

  console.log('\nCategories & suppliers');
  const category = (await call('/categories', { method: 'POST', body: { name: `Test ${Date.now()}`, sort_order: 99 } })).data;
  check('category created', category.id > 0);
  const supplier = (await call('/suppliers', { method: 'POST', body: { name: `Test Supplier ${Date.now()}`, phone: '0700000009' } })).data;
  check('supplier created', supplier.id > 0);

  console.log('\nProducts & stock');
  const sku = `TEST-${Date.now()}`;
  const product = (await call('/products', {
    method: 'POST',
    body: { sku, name: 'Test Product', category_id: category.id, supplier_id: supplier.id, cost_price: 100, selling_price: 200, stock_quantity: 10, reorder_level: 5, reorder_quantity: 20 }
  })).data;
  check('product created with 10 units', product.stock_quantity === 10);
  await call('/stock/receive', { method: 'POST', body: { product_id: product.id, quantity: 15, unit_cost: 110, supplier_id: supplier.id, reference: 'GRN-TEST' } });
  check('stock receipt -> 25 units', get('SELECT stock_quantity FROM products WHERE id = ?', product.id).stock_quantity === 25);
  await call('/stock/adjust', { method: 'POST', body: { product_id: product.id, new_quantity: 30, note: 'Cycle count' } });
  check('stock adjust -> 30 units', get('SELECT stock_quantity FROM products WHERE id = ?', product.id).stock_quantity === 30);
  const movements = await call(`/stock/movements?product_id=${product.id}`);
  check('movements recorded', movements.data.length >= 3);

  console.log('\nCustomers & sales');
  const customer = (await call('/customers', { method: 'POST', body: { name: 'Test Customer', phone: '0712345678' } })).data;
  const sale = (await call('/sales', {
    method: 'POST',
    body: {
      customer_id: customer.id,
      items: [{ product_id: product.id, quantity: 4 }],
      payments: [{ method: 'CASH', amount: 1000 }]
    }
  })).data;
  check('sale total 800', sale.total === 800);
  check('cash change 200', sale.change === 200);
  check('stock reduced to 26', get('SELECT stock_quantity FROM products WHERE id = ?', product.id).stock_quantity === 26);
  check('M-Pesa reference validation works', await (async () => {
    try {
      await call('/sales', { method: 'POST', body: { items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'MPESA', amount: 200 }] } });
      return false;
    } catch (error) { return error.message.includes('reference'); }
  })());
  check('insufficient stock blocked', await (async () => {
    try {
      await call('/sales', { method: 'POST', body: { items: [{ product_id: product.id, quantity: 999 }], payments: [{ method: 'CASH', amount: 999999 }] } });
      return false;
    } catch (error) { return error.message.includes('Insufficient'); }
  })());

  console.log('\nVoid & refund');
  await call(`/sales/${sale.id}/void`, { method: 'POST', body: { reason: 'Customer changed mind' } });
  check('void restores stock to 30', get('SELECT stock_quantity FROM products WHERE id = ?', product.id).stock_quantity === 30);
  const sale2 = (await call('/sales', {
    method: 'POST',
    body: { items: [{ product_id: product.id, quantity: 2 }], payments: [{ method: 'MPESA', amount: 400, reference: 'R123' }] }
  })).data;
  await call(`/sales/${sale2.id}/refund`, { method: 'POST', body: { reason: 'Returned' } });
  check('refund restores stock to 30', get('SELECT stock_quantity FROM products WHERE id = ?', product.id).stock_quantity === 30);

  await call('/sales', {
    method: 'POST',
    body: { items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'CASH', amount: 200 }] }
  });
  await call('/sales', {
    method: 'POST',
    body: {
      items: [{ product_id: product.id, quantity: 2 }],
      payments: [{ method: 'CASH', amount: 200 }, { method: 'MPESA', amount: 200, reference: 'SPLIT1' }]
    }
  });

  console.log('\nReports & settings');
  const dashboard = await call('/reports/dashboard?from=2020-01-01');
  check('dashboard revenue > 0', dashboard.data.summary.revenue > 0);
  check('dashboard has collections', dashboard.data.dailyCollections.length > 0);
  check('dashboard has fast movers', dashboard.data.fastMovers.length > 0);
  const collections = await call('/reports/daily-collections?from=2020-01-01');
  check('daily collections do not double-count split payments',
    !collections.data.some(row => Math.abs(row.revenue - (row.cash + row.mpesa + row.other)) > 0.01));
  const salesList = await call('/sales');
  check('unfiltered sales list works', salesList.data.length >= 2);
  await call('/settings', { method: 'PUT', body: { businessName: 'Test Bar', taxRate: 0.08 } });
  check('settings saved', get("SELECT value FROM settings WHERE key = 'businessName'").value === '"Test Bar"');

  console.log('\nUsers & roles');
  const role = (await call('/roles', { method: 'POST', body: { name: `Tester${Date.now()}`, permissions: ['pos.create', 'products.read'] } })).data;
  check('role created', role.id > 0);
  const user = (await call('/users', { method: 'POST', body: { username: `tester${Date.now()}`, full_name: 'Tester', password: 'test1234', role_id: role.id } })).data;
  check('user created', user.id > 0);
  check('system role deletion blocked', await (async () => {
    const roles = await call('/roles');
    const adminRole = roles.data.find(r => r.name === 'superuser');
    try { await call(`/roles/${adminRole.id}`, { method: 'DELETE' }); return false; } catch (error) { return error.message.includes('System'); }
  })());

  console.log('\nBusiness catalogues');
  const types = await call('/settings/catalogue-types');
  check('13 business catalogues available (11 + Bee Honey + Restaurant)', types.data.length === 13);
  const loaded = await call('/settings/catalogue', { method: 'POST', body: { businessType: 'pharmacy' } });
  check('pharmacy catalogue loaded', loaded.data.created > 15);
  const active = await call('/products?active=true&limit=5');
  check('only catalogue products active', active.pagination.total === loaded.data.created);
  check('catalogue stock is on the main branch', get('SELECT COUNT(*) c FROM branch_stock WHERE quantity > 0').c >= loaded.data.created);

  console.log(`\nALL ${checks} INTEGRATION CHECKS PASSED`);
} catch (error) {
  console.error('\nINTEGRATION TEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
