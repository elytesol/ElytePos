import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir = path.join(os.tmpdir(), `elytepos-branches-${Date.now()}`);
fs.mkdirSync(dataDir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dataDir;

const { startServer } = await import('../src/index.js');
const { closeDatabase, get } = await import('../src/db/database.js');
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
  const payload = await response.json();
  if (!response.ok) throw new Error(`${method} ${endpoint} -> ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}
function check(label, condition) {
  checks++;
  if (!condition) throw new Error(`Check failed: ${label}`);
  console.log(`  ok  ${label}`);
}
const stockOf = (productId, branchId) => get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', productId, branchId)?.quantity ?? 0;

try {
  token = (await call('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } })).token;
  const me = (await call('/auth/me')).user;
  check('superuser role', me.role === 'superuser');
  check('main branch on user', me.branchName === 'Main Branch');

  const branches = (await call('/branches')).data;
  check('main branch exists', branches.some(b => b.is_main));
  const child = (await call('/branches', { method: 'POST', body: { name: 'Westlands Branch', code: 'WEST', phone: '0711000001' } })).data;
  check('child branch created', child.id > 0 && !child.is_main);

  const product = (await call('/products?limit=1')).data[0];
  const mainId = branches.find(b => b.is_main).id;
  check('opening stock is on main branch', stockOf(product.id, mainId) > 0);

  await call('/stock/receive', { method: 'POST', body: { product_id: product.id, branch_id: mainId, quantity: 20, selling_price: 999 } });
  check('selling price updated on receipt', get('SELECT selling_price FROM products WHERE id = ?', product.id).selling_price === 999);
  check('main branch stock is positive', stockOf(product.id, mainId) > 0);

  const beforeMain = stockOf(product.id, mainId);
  const transfer = await call('/stock/transfer', {
    method: 'POST',
    body: { product_id: product.id, from_branch_id: mainId, to_branch_id: child.id, quantity: 10, note: 'Test transfer' }
  });
  check('transfer recorded', Boolean(transfer.data.reference));
  check('source branch reduced by 10', stockOf(product.id, mainId) === beforeMain - 10);
  check('destination increased by 10', stockOf(product.id, child.id) === 10);
  check('total stock unchanged', get('SELECT stock_quantity FROM products WHERE id = ?', product.id).stock_quantity === beforeMain);

  const secondChild = (await call('/branches', { method: 'POST', body: { name: 'Kilifi Branch', code: 'KIL' } })).data;
  const bulkProducts = (await call('/products?limit=2')).data;
  const bulk = await call('/stock/bulk-transfer', {
    method: 'POST',
    body: {
      from_branch_id: mainId,
      to_branch_id: secondChild.id,
      note: 'Bulk test',
      items: bulkProducts.map(product => ({ product_id: product.id, quantity: 4 }))
    }
  });
  check('bulk transfer moved both products', bulk.data.transferred === 2);
  check('bulk transfer shares one reference', bulk.data.lines.every(line => bulk.data.reference.startsWith('TRF-')));
  check('bulk transfer updated destination stock', bulkProducts.every(product => stockOf(product.id, secondChild.id) === 4));
  check('bulk transfer reported no errors', bulk.data.errors.length === 0);

  const childSale = await call('/sales', {
    method: 'POST',
    body: { branch_id: child.id, items: [{ product_id: product.id, quantity: 3 }], payments: [{ method: 'CASH', amount: 999 * 3 }] }
  });
  check('sale tagged to child branch', childSale.data.branch_id === child.id);
  check('child stock reduced by sale', stockOf(product.id, child.id) === 7);

  const allBranches = await call('/reports/dashboard?branch_id=all&from=2020-01-01');
  check('all-branches dashboard includes both branches', allBranches.data.branches.length >= 2);
  const childReport = await call('/reports/dashboard?branch_id=' + child.id + '&from=2020-01-01');
  check('child branch report sees child sale', childReport.data.summary.revenue >= 999 * 3);
  const mainReport = await call('/reports/dashboard?branch_id=' + mainId + '&from=2020-01-01');
  check('main branch report excludes child sale', mainReport.data.summary.revenue < childReport.data.summary.revenue);

  const comparison = await call('/reports/branch-comparison?from=2020-01-01');
  check('comparison includes all branches', comparison.branches.length >= 2);
  check('comparison totals match branch sum',
    Math.abs(comparison.totals.revenue - comparison.branches.reduce((sum, row) => sum + row.revenue, 0)) < 0.02);
  check('comparison payment split matches revenue',
    Math.abs(comparison.totals.revenue - (comparison.totals.cash + comparison.totals.mpesa + comparison.totals.other)) < 0.02);
  check('comparison has top product per branch', comparison.branches.some(row => row.topProduct !== '—'));

  const auditRows = (await call('/audit?limit=200')).data;
  check('transfer is audited', auditRows.some(row => row.action === 'STOCK_TRANSFER'));
  check('sale is audited', auditRows.some(row => row.action === 'SALE'));
  check('audit rows have timestamps', auditRows.every(row => Boolean(row.created_at)));

  const adminRole = (await call('/roles')).data.find(r => r.name === 'administrator');
  const account = (await call('/users', { method: 'POST', body: { username: `admin${Date.now()}`, full_name: 'Branch Admin', password: 'admin1234', role_id: adminRole.id, branch_id: child.id } })).data;
  check('administrator account scoped to child branch', account.branch_id === child.id);
  const superRole = (await call('/roles')).data.find(r => r.name === 'superuser');
  const adminToken = (await call('/auth/login', { method: 'POST', body: { username: account.username, password: 'admin1234' } })).token;
  token = adminToken;
  let blocked = false;
  try {
    await call('/users', { method: 'POST', body: { username: `su${Date.now()}`, full_name: 'Super', password: 'super1234', role_id: superRole.id } });
  } catch { blocked = true; }
  check('administrator cannot create a super-user', blocked);
  check('administrator can view all branches', (await call('/branches')).data.length >= 2);

  console.log(`\nALL ${checks} BRANCH CHECKS PASSED`);
} catch (error) {
  console.error('\nBRANCH TEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
