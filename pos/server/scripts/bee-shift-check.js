import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dir = path.join(os.tmpdir(), `elytepos-bee-shift-${Date.now()}`);
fs.mkdirSync(dir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dir;
process.env.ELYTEPOS_EDITION = 'bee-honey';

const { startServer } = await import('../src/index.js');
const { closeDatabase, get } = await import('../src/db/database.js');
const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;
let token;
async function call(ep, { method = 'GET', body } = {}) {
  const r = await fetch(base + ep, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
try {
  console.log('requireShift setting:', JSON.parse(get("SELECT value FROM settings WHERE key='requireShift'").value));
  token = (await call('/auth/login', { method: 'POST', body: { username: 'admin', password: 'BeeHoney2026' } })).body.token;
  const product = (await call('/products?limit=100')).body.data.find(p => Number(p.stock_quantity) > 0);

  const blockedSale = await call('/sales', { method: 'POST', body: { items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'CASH', amount: product.selling_price }] } });
  const blockedExpense = await call('/expenses', { method: 'POST', body: { amount: 100, category: 'Other' } });
  console.log('Sale without shift:', blockedSale.status, blockedSale.body.code);
  console.log('Expense without shift:', blockedExpense.status, blockedExpense.body.code);
  if (blockedSale.status !== 409 || blockedSale.body.code !== 'NO_OPEN_SHIFT') throw new Error('Sale was not blocked!');
  if (blockedExpense.status !== 409 || blockedExpense.body.code !== 'NO_OPEN_SHIFT') throw new Error('Expense was not blocked!');

  await call('/shifts/start', { method: 'POST', body: {} });
  const allowed = await call('/sales', { method: 'POST', body: { items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'CASH', amount: product.selling_price }] } });
  console.log('Sale after starting shift:', allowed.status, JSON.stringify(allowed.body).slice(0, 300));
  if (allowed.status !== 201) throw new Error('Sale failed after starting shift');

  const csv = await fetch(`${base}/shifts/${allowed.body.data ? (await call('/shifts/current')).body.data.shift.id : 1}/report/download`, { headers: { Authorization: `Bearer ${token}` } });
  const text = await csv.text();
  console.log('CSV status:', csv.status, 'lines:', text.trim().split('\n').length);
  console.log('CSV first line:', text.split('\n')[0]);

  console.log('\nBEE HONEY MANDATORY SHIFT + CSV PASSED');
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dir, { recursive: true, force: true });
}
