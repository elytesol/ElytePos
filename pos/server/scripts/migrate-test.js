import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const dir = path.join(os.tmpdir(), `elytepos-migrate-${Date.now()}`);
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(path.join(process.cwd(), 'data', 'elytepos.db'), path.join(dir, 'elytepos.db'));

const { initDatabase, closeDatabase, all, get } = await import('../src/db/database.js');
initDatabase({ dataDir: dir });

console.log('roles:', all('SELECT name FROM roles').map(r => r.name).join(', '));
console.log('branches:', all('SELECT name, is_main FROM branches').map(b => `${b.name}:${b.is_main}`).join(', '));
console.log('branchStock:', get('SELECT COUNT(*) c FROM branch_stock').c, 'products:', get('SELECT COUNT(*) c FROM products').c);
console.log('sales missing branch:', get('SELECT COUNT(*) c FROM sales WHERE branch_id IS NULL').c);
console.log('users missing branch:', get('SELECT COUNT(*) c FROM users WHERE branch_id IS NULL').c);
console.log('product stock total:', get('SELECT SUM(stock_quantity) s FROM products').s);
closeDatabase();
fs.rmSync(dir, { recursive: true, force: true });
