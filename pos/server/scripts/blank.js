import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { ROOT } from '../src/db/database.js';

const dataDir = process.env.ELYTEPOS_DATA_DIR || path.join(ROOT, 'data');
const files = ['elytepos.db', 'elytepos.db-wal', 'elytepos.db-shm'];

if (!process.argv.includes('--yes')) {
  console.error('This deletes all POS data and creates an EMPTY database (roles, users, settings, no products).');
  console.error('Run with --yes to confirm: npm run db:blank -- --yes');
  process.exit(1);
}

for (const file of files) {
  const target = path.join(dataDir, file);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
    console.log(`Deleted ${target}`);
  }
}

// Create the schema and the default roles/users/settings, but no demo products.
// First seed into a temporary database so the default accounts exist, then wipe
// the product/catalogue tables while keeping users, roles and settings.
const { initDatabase, closeDatabase, run, get, all } = await import('../src/db/database.js');
const { seedDatabase } = await import('../src/db/seed.js');
initDatabase({ dataDir, skipSeed: true });
seedDatabase({ run, get, all, now: new Date().toISOString() });

const counts = {};
counts.saleItems = run('DELETE FROM sale_items').changes;
counts.salePayments = run('DELETE FROM sale_payments').changes;
counts.sales = run('DELETE FROM sales').changes;
counts.movements = run('DELETE FROM stock_movements').changes;
counts.products = run('DELETE FROM products').changes;
counts.categories = run('DELETE FROM categories').changes;
counts.suppliers = run('DELETE FROM suppliers').changes;
counts.customers = run('DELETE FROM customers').changes;
run("DELETE FROM audit_log WHERE entity IN ('products', 'sales', 'stock')");
run("UPDATE settings SET value = '\"ElytePOS Bar\"' WHERE key = 'businessName'");
closeDatabase();

console.log('Blank installation created:', counts);
console.log('Default logins still work (admin / admin123). Import your opening stock from Products → Import opening stock.');
