import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { BUSINESS_TYPE_KEYS } from '../src/db/catalogs.js';

const results = [];
for (const type of BUSINESS_TYPE_KEYS) {
  const dataDir = path.join(os.tmpdir(), `elytepos-catalog-${type}-${Date.now()}`);
  fs.mkdirSync(dataDir, { recursive: true });
  process.env.ELYTEPOS_BUSINESS_TYPE = type;

  const database = await import(`../src/db/database.js?type=${type}`);
  database.initDatabase({ dataDir });
  const products = database.get('SELECT COUNT(*) c FROM products').c;
  const categories = database.get('SELECT COUNT(*) c FROM categories').c;
  const stored = JSON.parse(database.get("SELECT value FROM settings WHERE key = 'businessType'").value);
  database.closeDatabase();
  fs.rmSync(dataDir, { recursive: true, force: true });

  results.push({ type, products, categories, stored });
  if (products === 0 || categories === 0) throw new Error(`No preloaded products for ${type}`);
  if (stored !== type) throw new Error(`Business type not stored for ${type}`);
  console.log(`  ok  ${type}: ${products} products in ${categories} categories`);
}

console.log(`\nALL ${results.length} BUSINESS CATALOGUES PRELOADED`);
