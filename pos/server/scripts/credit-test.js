import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir = path.join(os.tmpdir(), `elytepos-credit-${Date.now()}`);
fs.mkdirSync(dataDir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dataDir;

const { startServer } = await import('../src/index.js');
const { closeDatabase } = await import('../src/db/database.js');
const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;
let token;
let checks = 0;
async function call(endpoint, { method = 'GET', body } = {}) {
  const response = await fetch(base + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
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
  const product = (await call('/products?limit=1')).data[0];

  // Mandatory shift setting: turn on, verify sales/expenses blocked, turn off
  await call('/settings', { method: 'PUT', body: { requireShift: true } });
  let blockedSale = false, blockedExpense = false;
  try { await call('/sales', { method: 'POST', body: { items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'CASH', amount: product.selling_price }] } }); } catch { blockedSale = true; }
  try { await call('/expenses', { method: 'POST', body: { amount: 100, category: 'Other' } }); } catch { blockedExpense = true; }
  check('mandatory shift blocks sales', blockedSale);
  check('mandatory shift blocks expenses', blockedExpense);
  await call('/settings', { method: 'PUT', body: { requireShift: false } });

  // Full credit sale (no payment)
  const credit = await call('/sales', {
    method: 'POST',
    body: { is_credit: true, credit_note: 'Pay on Friday', items: [{ product_id: product.id, quantity: 2 }], payments: [] }
  });
  check('credit sale created', credit.data.is_credit === 1 && credit.data.payment_status === 'UNPAID');
  check('full balance due', credit.data.credit_balance === product.selling_price * 2);

  // Partial repayment via M-Pesa
  const pay1 = await call(`/sales/${credit.data.id}/credit-payment`, {
    method: 'POST', body: { amount: 100, method: 'MPESA', reference: 'CREDIT-MP-1' }
  });
  check('partial repayment recorded', pay1.data.sale.payment_status === 'PARTIAL');
  check('remaining balance correct', pay1.data.sale.credit_balance === product.selling_price * 2 - 100);

  // Final repayment
  const pay2 = await call(`/sales/${credit.data.id}/credit-payment`, {
    method: 'POST', body: { amount: product.selling_price * 2 - 100, method: 'CASH' }
  });
  check('credit sale settled', pay2.data.sale.payment_status === 'PAID' && pay2.data.sale.credit_balance === 0);

  // Partial deposit at sale time
  const credit2 = await call('/sales', {
    method: 'POST',
    body: { is_credit: true, items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'CASH', amount: 50 }] }
  });
  check('deposit at credit sale', credit2.data.amount_paid === 50 && credit2.data.payment_status === 'PARTIAL');

  const report = await call('/reports/credits');
  check('cumulative user report includes credits', report.users.length === 1 && report.users[0].credit_sales === 2);
  check('report totals match', report.totals.credit_total === product.selling_price * 3 && report.totals.outstanding === product.selling_price - 50);
  check('repayment methods listed', report.payments.length === 2 && report.payments.some(p => p.method === 'MPESA'));

  console.log(`\nALL ${checks} CREDIT/SHIFT CHECKS PASSED`);
} catch (error) {
  console.error('\nCREDIT TEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
