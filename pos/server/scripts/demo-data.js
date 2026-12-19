import 'dotenv/config';
import dayjs from 'dayjs';
import { initDatabase, closeDatabase, get, all, run, transaction, nextInvoiceNumber } from '../src/db/database.js';

initDatabase();

const products = all('SELECT * FROM products WHERE is_active = 1');
const users = all("SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE u.is_active = 1 AND r.name IN ('admin', 'manager', 'cashier')");
const customers = all('SELECT id FROM customers');

if (products.length === 0 || users.length === 0) {
  console.error('No products or users available.');
  process.exit(1);
}

const COUNT = Number(process.env.DEMO_SALES_COUNT || 180);
const DAYS = Number(process.env.DEMO_SALES_DAYS || 30);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// Beers and soft drinks sell more often than premium spirits.
const weighted = [];
for (const product of products) {
  const weight = product.selling_price < 300 ? 8 : product.selling_price < 900 ? 4 : 2;
  for (let i = 0; i < weight; i++) weighted.push(product);
}

transaction(() => {
  for (let i = 0; i < COUNT; i++) {
    const daysAgo = rand(0, DAYS - 1);
    const hour = Math.random() < 0.65 ? rand(17, 23) : rand(9, 16);
    const date = dayjs().subtract(daysAgo, 'day').hour(hour).minute(rand(0, 59)).second(rand(0, 59));
    const saleDate = date.toISOString();
    const cashier = pick(users);
    const customer = customers.length && Math.random() < 0.25 ? pick(customers).id : null;
    const itemCount = rand(1, 4);
    const chosen = new Set();
    const lines = [];
    let subtotal = 0;
    let profit = 0;

    while (lines.length < itemCount) {
      const product = pick(weighted);
      if (chosen.has(product.id)) continue;
      chosen.add(product.id);
      const quantity = Math.min(rand(1, 3), Math.max(1, product.stock_quantity));
      if (quantity <= 0) continue;
      const lineTotal = quantity * product.selling_price;
      lines.push({ product, quantity, lineTotal });
      subtotal += lineTotal;
      profit += (product.selling_price - product.cost_price) * quantity;
    }
    if (!lines.length) continue;

    const total = Math.round(subtotal * 100) / 100;
    const invoiceNo = nextInvoiceNumber('POS');
    const now = saleDate;
    const result = run(
      `INSERT INTO sales (invoice_no, customer_id, user_id, subtotal, discount, tax, total, profit, status, notes, sale_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 0, ?, ?, 'COMPLETED', '', ?, ?, ?)`,
      invoiceNo, customer, cashier.id, total, total, Math.round(profit * 100) / 100, saleDate, now, now
    );
    const saleId = Number(result.lastInsertRowid);

    for (const line of lines) {
      run(`INSERT INTO sale_items (sale_id, product_id, product_name, sku, quantity, unit_price, unit_cost, discount, line_total, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        saleId, line.product.id, line.product.name, line.product.sku, line.quantity,
        line.product.selling_price, line.product.cost_price, line.lineTotal, now);
      const balance = Math.max(0, line.product.stock_quantity - line.quantity);
      run('UPDATE products SET stock_quantity = ? WHERE id = ?', balance, line.product.id);
      run(`INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, created_at)
           VALUES (?, 'SALE', ?, ?, ?, ?, ?, ?, ?)`,
        line.product.id, -line.quantity, balance, line.product.cost_price, invoiceNo, 'Demo sale', cashier.id, now);
    }

    const roll = Math.random();
    if (roll < 0.55) {
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        saleId, 'CASH', total, '', now);
    } else if (roll < 0.9) {
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        saleId, 'MPESA', total, `Q${String(rand(10000, 99999))}${String(rand(1000, 9999))}`, now);
    } else {
      const half = Math.round(total / 2 * 100) / 100;
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        saleId, 'CASH', half, '', now);
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        saleId, 'MPESA', Math.round((total - half) * 100) / 100, `Q${rand(10000, 99999)}`, now);
    }
  }
});

console.log(`Demo data loaded: ${COUNT} sales across the last ${DAYS} days.`);
closeDatabase();
