import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEE_HONEY_PRODUCTS } from '../src/db/bee-honey.js';
import { BEE_HONEY_OPENING_STOCK } from '../src/db/bee-honey-opening.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/bee-honey-stock.csv');
const cell = value => {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const rows = ['name,quantity,cost_price,selling_price',
  ...BEE_HONEY_PRODUCTS.map(([name, , , price]) => [name, BEE_HONEY_OPENING_STOCK[name] || 0, Math.round(price * 0.6), price].map(cell).join(','))];
fs.writeFileSync(out, '\uFEFF' + rows.join('\r\n') + '\r\n');
console.log(`Wrote ${BEE_HONEY_PRODUCTS.length} products to ${out}`);
