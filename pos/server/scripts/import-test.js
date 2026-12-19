import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir = path.join(os.tmpdir(), `elytepos-import-${Date.now()}`);
fs.mkdirSync(dataDir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dataDir;

const { startServer } = await import('../src/index.js');
const { closeDatabase, get } = await import('../src/db/database.js');
const { getStockValuation } = await import('../src/utils/valuation.js');
const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;
let token;
let checks = 0;

async function call(endpoint, { method = 'GET', body, text = false } = {}) {
  const response = await fetch(base + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = text ? await response.text() : await response.json();
  if (!response.ok) throw new Error(`${method} ${endpoint} -> ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

function check(label, condition) {
  checks++;
  if (!condition) throw new Error(`Check failed: ${label}`);
  console.log(`  ok  ${label}`);
}

try {
  token = (await call('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } })).token;

  const template = await call('/products/template.csv', { text: true });
  check('template has required header', template.includes('name,quantity,cost_price,selling_price'));
  check('template has no supplier column', !template.toLowerCase().includes('supplier'));

  const exported = await call('/products/export.csv', { text: true });
  check('export includes seeded products', exported.includes('Tusker Lager 500ml'));

  const before = await call('/stock/valuation');
  const shared = getStockValuation();
  check('valuation endpoints agree', before.data.costValue === shared.costValue && before.data.retailValue === shared.retailValue);

  const rows = [
    { name: 'Tusker Lager 500ml', quantity: 60, cost_price: 140, selling_price: 260 },
    { name: 'Brand New Beer 500ml', quantity: 24, cost_price: 90, selling_price: 180, category: 'Beer' },
    { name: 'Muratina Special', quantity: 10, selling_price: 500 },
    { name: '', quantity: 5 },
    { name: 'Bad Price', cost_price: 'abc' }
  ];
  const result = await call('/products/import', {
    method: 'POST',
    body: { rows, mode: 'set' }
  });
  check('2 products created', result.data.created === 2);
  check('1 product updated', result.data.updated === 1);
  check('2 bad rows reported', result.data.errors.length === 2);
  const tusker = get("SELECT * FROM products WHERE name = 'Tusker Lager 500ml'");
  check('opening stock set to 60', tusker.stock_quantity === 60);
  check('cost updated to 140', tusker.cost_price === 140);
  check('price updated to 260', tusker.selling_price === 260);
  const brandNew = get("SELECT * FROM products WHERE name = 'Brand New Beer 500ml'");
  check('new product has no supplier', brandNew.supplier_id === null);
  check('new product got category', Boolean(brandNew.category_id));
  check('new product has generated sku', /^IMP-\d+$/.test(brandNew.sku));

  const addResult = await call('/products/import', {
    method: 'POST',
    body: { rows: [{ sku: brandNew.sku, quantity: 6 }], mode: 'add' }
  });
  check('add mode incremented stock', get('SELECT stock_quantity FROM products WHERE id = ?', brandNew.id).stock_quantity === 30);
  check('add mode counted update', addResult.data.updated === 1);

  const replace = await call('/products/import', {
    method: 'POST',
    body: { rows: [{ name: 'Only Product', quantity: 5, cost_price: 10, selling_price: 20 }], replaceCatalogue: true }
  });
  check('replace deactivated old catalogue', replace.data.deactivated > 0);
  check('replace created new product', replace.data.created === 1);
  check('old product is inactive', get("SELECT is_active FROM products WHERE name = 'Tusker Lager 500ml'").is_active === 0);

  const afterValuation = await call('/reports/stock-valuation');
  check('valuation remains internally consistent', afterValuation.data.costValue === getStockValuation().costValue);
  check('valuation uses active stock only', afterValuation.data.costValue === 10 * 5);

  console.log(`\nALL ${checks} IMPORT/VALUATION CHECKS PASSED`);
} catch (error) {
  console.error('\nTEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
