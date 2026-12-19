import 'dotenv/config';
import dayjs from 'dayjs';
import path from 'node:path';
import { initDatabase, closeDatabase, get, all, run, transaction, syncProductStock, nextInvoiceNumber, audit } from '../src/db/database.js';

initDatabase();

const branchName = process.env.DEMO_BRANCH_NAME || 'Westlands Branch';
const branch = get('SELECT * FROM branches WHERE name = ? COLLATE NOCASE', branchName);
if (!branch) {
  console.error(`Branch not found: ${branchName}`);
  process.exit(1);
}

const main = get('SELECT * FROM branches WHERE is_main = 1');
const products = all(
  `SELECT p.*, COALESCE(bs.quantity, 0) AS main_stock
   FROM products p LEFT JOIN branch_stock bs ON bs.product_id = p.id AND bs.branch_id = ?
   WHERE p.is_active = 1 AND bs.quantity > 0
   ORDER BY p.selling_price ASC LIMIT 18`,
  main.id
);
const users = all(
  `SELECT u.id FROM users u WHERE u.is_active = 1 AND u.branch_id = ?`,
  branch.id
);
const cashier = users[0] || get('SELECT id FROM users WHERE is_active = 1 LIMIT 1');
if (!products.length || !cashier) {
  console.error('No source stock or cashier available.');
  process.exit(1);
}

const COUNT = Number(process.env.DEMO_BRANCH_SALES || 70);
const DAYS = Number(process.env.DEMO_BRANCH_DAYS || 30);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const branchStockOf = (productId) => get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', productId, branch.id)?.quantity ?? 0;
const setBranchStock = (productId, quantity) => {
  run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
    branch.id, productId, quantity, new Date().toISOString());
  syncProductStock(productId);
};
const movement = (productId, type, quantity, balance, cost, reference, note) => {
  run(`INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    productId, type, quantity, balance, cost, reference, note, cashier.id, branch.id, new Date().toISOString());
};

transaction(() => {
  // Opening stock for the branch, transferred from the main branch.
  const reference = `TRF-${dayjs().format('YYYYMMDD-HHmmss')}-DEMO`;
  for (const product of products) {
    const quantity = Math.min(Math.max(8, rand(10, 40)), Math.floor(product.main_stock));
    if (quantity <= 0) continue;
    const current = branchStockOf(product.id);
    setBranchStock(product.id, current + quantity);
    movement(product.id, 'TRANSFER_IN', quantity, current + quantity, product.cost_price, reference, `Opening stock for ${branch.name}`);
  }

  // Sales across the last N days.
  const stocked = products.filter(product => branchStockOf(product.id) > 0);
  for (let i = 0; i < COUNT; i++) {
    const daysAgo = rand(0, DAYS - 1);
    const hour = Math.random() < 0.7 ? rand(16, 23) : rand(9, 15);
    const date = dayjs().subtract(daysAgo, 'day').hour(hour).minute(rand(0, 59)).second(rand(0, 59));
    const saleDate = date.toISOString();
    const chosen = new Set();
    const lines = [];
    let subtotal = 0;
    let profit = 0;

    while (lines.length < Math.min(rand(1, 4), stocked.length)) {
      const product = pick(stocked);
      if (chosen.has(product.id)) continue;
      const available = branchStockOf(product.id);
      if (available <= 0) continue;
      chosen.add(product.id);
      const quantity = Math.min(rand(1, 3), available);
      lines.push({ product, quantity, lineTotal: quantity * product.selling_price });
      subtotal += quantity * product.selling_price;
      profit += (product.selling_price - product.cost_price) * quantity;
    }
    if (!lines.length) continue;

    const total = Math.round(subtotal * 100) / 100;
    const invoiceNo = nextInvoiceNumber('POS');
    const saleResult = run(
      `INSERT INTO sales (invoice_no, user_id, branch_id, subtotal, discount, tax, total, profit, status, notes, sale_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 0, ?, ?, 'COMPLETED', ?, ?, ?, ?)`,
      invoiceNo, cashier.id, branch.id, total, total, Math.round(profit * 100) / 100, 'Demo sale', saleDate, saleDate, saleDate
    );
    const saleId = Number(saleResult.lastInsertRowid);

    for (const line of lines) {
      run(`INSERT INTO sale_items (sale_id, product_id, product_name, sku, quantity, unit_price, unit_cost, discount, line_total, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        saleId, line.product.id, line.product.name, line.product.sku, line.quantity,
        line.product.selling_price, line.product.cost_price, line.lineTotal, saleDate);
      const balance = branchStockOf(line.product.id) - line.quantity;
      setBranchStock(line.product.id, balance);
      movement(line.product.id, 'SALE', -line.quantity, balance, line.product.cost_price, invoiceNo, 'Demo sale');
    }

    if (Math.random() < 0.6) {
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        saleId, 'CASH', total, '', saleDate);
    } else {
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        saleId, 'MPESA', total, `Q${rand(10000, 99999)}`, saleDate);
    }
  }
});

audit(null, 'DEMO_DATA', 'branches', branch.id, `${branch.name} stocked and ${COUNT} demo sales generated`);
console.log(`${branch.name} updated: ${products.length} products stocked, ${COUNT} sales generated.`);
closeDatabase();
