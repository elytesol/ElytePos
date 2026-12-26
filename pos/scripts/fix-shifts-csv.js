import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../server/src/routes/shifts.js');
let text = fs.readFileSync(file, 'utf8');
const start = text.indexOf('  const lines = [');
const end = text.indexOf("  const csv = '\\uFEFF'", start);
if (start < 0 || end < 0) throw new Error('Could not locate CSV block');

const replacement = `  const lines = [
    ['Product','SKU','Unit','Opening stock','Sold','Other movements','Closing stock','Cost price','Selling price','Closing cost value','Closing retail value'].join(','),
  ];
  rows.forEach(row => {
    const movementsNet = (row.other_movements || []).reduce((sum, m) => sum + Number(m.quantity || 0), 0);
    const qty = Number(row.quantity || 0);
    lines.push([
      cell(row.name), cell(row.sku), cell(row.unit),
      Number(row.opening_quantity || 0),
      Number(row.sold_quantity || 0),
      movementsNet,
      qty,
      money(row.cost_price || 0),
      money(row.selling_price || 0),
      money(qty * (row.cost_price || 0)),
      money(qty * (row.selling_price || 0))
    ].join(','));
  });
`;

text = text.slice(0, start) + replacement + text.slice(end);
fs.writeFileSync(file, text);
console.log('Fixed shifts.js CSV block');
