import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir = path.join(os.tmpdir(), `elytepos-smoke-${Date.now()}`);
fs.mkdirSync(dataDir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dataDir;

const { startServer } = await import('../src/index.js');
const { closeDatabase } = await import('../src/db/database.js');

const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;

async function call(endpoint, { method = 'GET', token, body } = {}) {
  const response = await fetch(base + endpoint, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${method} ${endpoint} -> ${response.status}: ${JSON.stringify(json)}`);
  return json;
}

try {
  const login = await call('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } });
  const token = login.token;
  console.log('Login OK:', login.user.username, login.user.role);

  const products = await call('/products?limit=5', { token });
  console.log('Products OK. Total:', products.pagination.total, '| First:', products.data[0].name);

  const muratina = await call('/products?search=muratina', { token });
  console.log('Muratina OK:', muratina.data.map(p => p.name).join(', '));

  const lowStock = await call('/stock/low-stock', { token });
  console.log('Low stock OK. Count:', lowStock.data.length);

  const target = products.data.find(p => p.stock_quantity > 10);
  const sale = await call('/sales', {
    method: 'POST',
    token,
    body: {
      items: [{ product_id: target.id, quantity: 2 }],
      payments: [{ method: 'MPESA', amount: target.selling_price * 2, reference: 'TEST12345' }]
    }
  });
  console.log('Sale OK:', sale.data.invoice_no, '| Total:', sale.data.total, '| Change:', sale.data.change);

  const dashboard = await call('/reports/dashboard?from=2020-01-01', { token });
  console.log('Dashboard OK. Revenue:', dashboard.data.summary.revenue, '| Fast movers:', dashboard.data.fastMovers.length);

  const receipt = await fetch(`${base}/sales/${sale.data.id}/receipt?format=html`, { headers: { Authorization: `Bearer ${token}` } });
  const html = await receipt.text();
  if (!html.includes('ElytePOS Bar')) throw new Error('Receipt is missing the store name at the top');
  if (!html.includes('Powered by Elytesol Limited')) throw new Error('Receipt is missing the Elytesol branding');
  if (!html.includes('elytesol.com') || !html.includes('0729161741')) throw new Error('Receipt is missing Elytesol contact details');
  console.log('Receipt OK. Store name, branding and contact details present.');

  await call('/settings', { method: 'PUT', token, body: { businessName: 'Junga Test Bar' } });
  const secondSale = await call('/sales', {
    method: 'POST',
    token,
    body: { items: [{ product_id: target.id, quantity: 1 }], payments: [{ method: 'CASH', amount: target.selling_price }] }
  });
  const secondReceipt = await (await fetch(`${base}/sales/${secondSale.data.id}/receipt?format=html`, {
    headers: { Authorization: `Bearer ${token}` }
  })).text();
  if (!secondReceipt.includes('Junga Test Bar')) throw new Error('Receipt did not use the updated store name');
  console.log('Receipt header follows Settings.businessName.');

  const roles = await call('/roles', { token });
  console.log('Roles OK:', roles.data.map(r => r.name).join(', '));

  console.log('\nALL SMOKE TESTS PASSED');
} catch (error) {
  console.error('SMOKE TEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
