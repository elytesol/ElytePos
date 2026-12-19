/** Minimal RFC-4180 style CSV parser (handles quoted fields, commas and newlines). */
export function parseCSV(text) {
  const input = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') { field += '"'; index += 1; }
        else quoted = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') { quoted = true; continue; }
    if (char === ',') { row.push(field.trim()); field = ''; continue; }
    if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      field = '';
      continue;
    }
    field += char;
  }
  row.push(field.trim());
  if (row.some(cell => cell !== '')) rows.push(row);
  return rows;
}

const ALIASES = {
  name: 'name', product: 'name', productname: 'name', 'product name': 'name', item: 'name',
  sku: 'sku', code: 'sku',
  category: 'category',
  unit: 'unit',
  quantity: 'quantity', qty: 'quantity', stock: 'quantity', stockquantity: 'quantity', openingstock: 'quantity',
  costprice: 'cost_price', cost: 'cost_price', 'cost price': 'cost_price',
  sellingprice: 'selling_price', price: 'selling_price', 'selling price': 'selling_price', sell: 'selling_price',
  reorderlevel: 'reorder_level', reorder: 'reorder_level',
  reorderquantity: 'reorder_quantity'
};

export function rowsToProducts(grid) {
  if (!grid.length) return [];
  const header = grid[0].map(cell => ALIASES[cell.toLowerCase().trim()] || cell.toLowerCase().trim());
  return grid.slice(1).map(cells => {
    const row = {};
    header.forEach((key, index) => { row[key] = cells[index] ?? ''; });
    return row;
  });
}

export function downloadText(filename, text, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
