import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dir = path.join(os.tmpdir(), `elytepos-bee-${Date.now()}`);
fs.mkdirSync(dir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dir;

const { initDatabase, closeDatabase, get, all } = await import('../src/db/database.js');
initDatabase({ dataDir: dir });

console.log('products:', get('SELECT COUNT(*) c FROM products').c);
console.log('categories:', all('SELECT name FROM categories').map(r => r.name).join(', '));
console.log('users:', all('SELECT username, full_name FROM users').map(u => `${u.username} (${u.full_name})`).join(', '));
console.log('suppliers:', get('SELECT COUNT(*) c FROM suppliers').c);
console.log('opening stock units:', get('SELECT COALESCE(SUM(quantity),0) s FROM branch_stock').s);
console.log('business name:', JSON.parse(get("SELECT value FROM settings WHERE key = 'businessName'").value));
console.log('business type:', JSON.parse(get("SELECT value FROM settings WHERE key = 'businessType'").value));
console.log('sample products:', all('SELECT name, selling_price FROM products LIMIT 5').map(p => `${p.name}=${p.selling_price}`).join(' | '));
closeDatabase();
fs.rmSync(dir, { recursive: true, force: true });
