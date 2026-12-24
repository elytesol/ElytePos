import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir = path.join(os.tmpdir(), `elytepos-shifts-${Date.now()}`);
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
  check('no open shift initially', (await call('/shifts/current')).data === null);

  const started = await call('/shifts/start', { method: 'POST', body: { opening_cash: 5000, notes: 'Morning' } });
  const shiftId = started.data.shift.id;
  check('shift started', started.data.shift.status === 'OPEN');
  check('opening stock available on start', started.data.stock.opening.length > 50);
  check('opening stock summary computed', started.data.stock.openingSummary.units > 0);

  await call('/expenses', { method: 'POST', body: { category: 'Transport & Fuel', description: 'Diesel', amount: 400, method: 'CASH' } });
  await call('/expenses', { method: 'POST', body: { category: 'M-Pesa Charges', description: 'Till top-up', amount: 100, method: 'MPESA', reference: 'EXP-MP-1' } });

  const product = (await call('/products?limit=1')).data[0];
  await call('/sales', {
    method: 'POST',
    body: {
      items: [{ product_id: product.id, quantity: 2 }],
      payments: [{ method: 'CASH', amount: product.selling_price }, { method: 'MPESA', amount: product.selling_price, reference: 'SALE-MP-1' }]
    }
  });

  const live = await call('/shifts/current');
  check('live shift report shows collections', live.data.collections.revenue === product.selling_price * 2);
  check('live shift report shows both tenders', live.data.collections.cash > 0 && live.data.collections.mpesa > 0);
  check('live shift report shows expenses', live.data.expenses.total === 500);
  check('live shift report shows net collection', live.data.netCollection === product.selling_price * 2 - 500);

  const ended = await call(`/shifts/${shiftId}/end`, { method: 'POST', body: { closing_cash: 6000 } });
  check('shift closed', ended.data.shift.status === 'CLOSED' && Boolean(ended.data.shift.ended_at));
  check('closing stock captured', ended.data.stock.closing.length > 50);
  check('shift report has sold quantities', ended.data.stock.closing.some(row => row.sold_quantity === 2));
  check('expenses by method recorded', ended.data.expenses.byMethod.CASH === 400 && ended.data.expenses.byMethod.MPESA === 100);

  const reports = await call('/shifts');
  check('shift history lists closed shift', reports.data.length === 1);
  const reopened = await call('/shifts/start', { method: 'POST', body: {} });
  check('can start new shift after ending', reopened.data.shift.status === 'OPEN' && reopened.data.shift.id !== shiftId);

  // Time-based query checks
  const now = new Date();
  const hhmm = (offsetMinutes) => new Date(now.getTime() + offsetMinutes * 60000).toTimeString().slice(0, 5);
  const date = now.toISOString().slice(0, 10);
  const narrow = await call(`/sales?from=${date}&from_time=${hhmm(-1)}&to=${date}&to_time=${hhmm(1)}`);
  check('time-filtered sales query works', narrow.summary.revenue === product.selling_price * 2);
  const empty = await call(`/sales?from=${date}&from_time=${hhmm(-120)}&to=${date}&to_time=${hhmm(-90)}`);
  check('time filter excludes outside window', empty.summary.revenue === 0);
  const dashboard = await call(`/reports/dashboard?from=${date}&from_time=${hhmm(-1)}&to=${date}&to_time=${hhmm(1)}`);
  check('dashboard supports time filtering', dashboard.data.period.from.includes(':') && dashboard.data.summary.revenue === product.selling_price * 2);

  console.log(`\nALL ${checks} SHIFT/EXPENSE/TIME CHECKS PASSED`);
} catch (error) {
  console.error('\nSHIFT TEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
