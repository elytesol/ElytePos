import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
function parseCSV(text) {
  const input = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"') { if (input[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ',') { row.push(field.trim()); field = ''; continue; }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && input[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = []; field = '';
      continue;
    }
    field += c;
  }
  row.push(field.trim());
  if (row.some(cell => cell !== '')) rows.push(row);
  return rows;
}

function rowsToProducts(grid) {
  if (!grid.length) return [];
  const header = grid[0].map(cell => cell.toLowerCase().trim());
  return grid.slice(1).map(cells => {
    const row = {};
    header.forEach((key, i) => { row[key] = cells[i] ?? ''; });
    return row;
  });
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const csvPath = path.join(root, 'us', 'transcription-1-2.csv');
const outFile = path.join(root, 'pos', 'server', 'src', 'db', 'bee-honey-opening.js');

const grid = parseCSV(fs.readFileSync(csvPath, 'utf8'));
const rows = rowsToProducts(grid);
const number = value => {
  if (value === undefined || value === null || String(value).trim() === '') return 0;
  const parsed = Number(String(value).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};
const normaliseName = name => String(name || '').trim().replace(/^2520ml Blue Ice$/, '250ml Blue Ice');

const opening = {};
const discrepancies = [];
let lineTotal = 0;

for (const row of rows) {
  const name = normaliseName(row.item);
  if (!name) continue;
  const open = number(row.opening);
  const add = number(row.add);
  const computed = Math.round((open + add) * 100) / 100;
  const stated = row.total === undefined || String(row.total).trim() === '' ? null : number(row.total);
  if (stated !== null && Math.abs(stated - computed) > 0.001) {
    discrepancies.push({ no: row.no, name, opening: open, add, computed, stated });
  }
  opening[name] = Math.round(((opening[name] || 0) + computed) * 100) / 100;
  lineTotal += computed;
}

const entries = Object.entries(opening).sort(([a], [b]) => a.localeCompare(b));
const body = `/**
 * Opening stock generated from us/transcription-1-2.csv.
 * Exact quantity for every product = Opening + Add from the transcribed sheets.
 * Duplicate item lines (e.g. Manyatta 31 & 75) are summed under the one product.
 * Generated ${new Date().toISOString()}
 */
export const BEE_HONEY_OPENING_STOCK = {
${entries.map(([name, qty]) => `  ${JSON.stringify(name)}: ${qty},`).join('\n')}
};
`;

fs.writeFileSync(outFile, body);
console.log(`Products with stock: ${entries.length}`);
console.log(`Total units loaded: ${entries.reduce((sum, [, qty]) => sum + qty, 0)} (transcribed sheet lines sum: ${lineTotal})`);
if (discrepancies.length) console.log('Computed Opening+Add differs from typed Total column:', discrepancies);
