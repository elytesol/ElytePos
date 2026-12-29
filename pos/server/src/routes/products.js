import { Router } from 'express';
import { all, get, run, transaction, syncProductStock, audit } from '../db/database.js';
import { requireAuth, requirePermission, resolveBranch } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination, asBool, money } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const SELECT = `
  SELECT p.*, c.name AS category_name, s.name AS supplier_name
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN suppliers s ON s.id = p.supplier_id
`;

export function formatProduct(row) {
  if (!row) return row;
  let portions = [];
  const raw = typeof row.portions === 'string' ? row.portions : (row.portions ?? '[]');
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) portions = parsed;
  } catch {
    portions = [];
  }
  return {
    ...row,
    image_url: row.image_url || '',
    is_portioned: row.is_portioned ? 1 : 0,
    portions
  };
}

export function validatePortions(value) {
  if (value === undefined || value === null || value === '') return [];
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); }
    catch { throw new AppError('portions must be a valid JSON array', 400, 'VALIDATION'); }
  }
  if (!Array.isArray(parsed)) throw new AppError('portions must be an array', 400, 'VALIDATION');
  if (parsed.length > 10) throw new AppError('portions can contain at most 10 options', 400, 'VALIDATION');
  return parsed.map((portion, index) => {
    if (!portion || typeof portion !== 'object' || Array.isArray(portion)) {
      throw new AppError(`portions[${index}] must be an object`, 400, 'VALIDATION');
    }
    const name = String(portion.name ?? '').trim();
    if (!name || name.length > 60) {
      throw new AppError(`portions[${index}].name is required (max 60 characters)`, 400, 'VALIDATION');
    }
    const multiplier = Number(portion.multiplier);
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      throw new AppError(`portions[${index}].multiplier must be a positive number`, 400, 'VALIDATION');
    }
    const out = { name, multiplier: money(multiplier) };
    if (portion.price !== undefined && portion.price !== null && portion.price !== '') {
      const price = Number(portion.price);
      if (!Number.isFinite(price) || price < 0) {
        throw new AppError(`portions[${index}].price must be a non-negative number`, 400, 'VALIDATION');
      }
      out.price = money(price);
    }
    return out;
  });
}

function validateProduct(body, partial = false) {
  const out = {};
  const required = ['name', 'sku', 'selling_price'];
  if (!partial) {
    for (const field of required) {
      if (body[field] === undefined || body[field] === null || body[field] === '') {
        throw new AppError(`${field} is required`, 400, 'VALIDATION');
      }
    }
  }
  const map = {
    sku: 'sku', barcode: 'barcode', name: 'name', category_id: 'category_id', supplier_id: 'supplier_id',
    unit: 'unit', cost_price: 'cost_price', selling_price: 'selling_price', stock_quantity: 'stock_quantity',
    reorder_level: 'reorder_level', reorder_quantity: 'reorder_quantity', description: 'description',
    image_url: 'image_url'
  };
  for (const [input, column] of Object.entries(map)) {
    if (body[input] !== undefined) out[column] = body[input];
  }
  if (out.image_url !== undefined) {
    const url = String(out.image_url ?? '').trim();
    if (url.length > 2000) throw new AppError('image_url is too long (max 2000 characters)', 400, 'VALIDATION');
    out.image_url = url;
  }
  if (body.is_active !== undefined) out.is_active = asBool(body.is_active) ? 1 : 0;
  if (body.track_stock !== undefined) out.track_stock = asBool(body.track_stock) ? 1 : 0;
  if (body.is_portioned !== undefined) out.is_portioned = asBool(body.is_portioned) ? 1 : 0;
  if (body.portions !== undefined) out.portions = JSON.stringify(validatePortions(body.portions));
  if (out.cost_price !== undefined) out.cost_price = money(out.cost_price);
  if (out.selling_price !== undefined) out.selling_price = money(out.selling_price);
  if (out.stock_quantity !== undefined) out.stock_quantity = Number(out.stock_quantity) || 0;
  if (out.reorder_level !== undefined) out.reorder_level = Number(out.reorder_level) || 0;
  if (out.reorder_quantity !== undefined) out.reorder_quantity = Number(out.reorder_quantity) || 0;
  return out;
}

router.get('/', requirePermission('products.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const clauses = [];
  const params = [];

  if (req.query.search) {
    clauses.push('(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)');
    const term = `%${req.query.search}%`;
    params.push(term, term, term);
  }
  if (req.query.category_id) { clauses.push('p.category_id = ?'); params.push(req.query.category_id); }
  if (req.query.supplier_id) { clauses.push('p.supplier_id = ?'); params.push(req.query.supplier_id); }
  if (req.query.active !== undefined) { clauses.push('p.is_active = ?'); params.push(asBool(req.query.active, true) ? 1 : 0); }
  if (asBool(req.query.low_stock)) clauses.push('p.track_stock = 1 AND p.stock_quantity <= p.reorder_level');

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS c FROM products p ${where}`, ...params).c;
  const rows = all(`${SELECT} ${where} ORDER BY c.sort_order, p.name LIMIT ? OFFSET ?`, ...params, limit, offset);
  res.json({ success: true, data: rows.map(formatProduct), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get('/lookup', requirePermission('products.read'), asyncHandler(async (req, res) => {
  const { sku, barcode } = req.query;
  if (!sku && !barcode) throw new AppError('sku or barcode is required', 400, 'VALIDATION');
  const product = get(`${SELECT} WHERE p.sku = ? OR (p.barcode <> '' AND p.barcode = ?) LIMIT 1`, sku || '', barcode || '');
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
  res.json({ success: true, data: formatProduct(product) });
}));

const TEMPLATE_HEADER = 'name,quantity,cost_price,selling_price';
const EXPORT_HEADER = 'name,sku,quantity,cost_price,selling_price';

function csvCell(value) {
  const text = value === undefined || value === null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function optionalNumber(value, field, rowNumber) {
  if (value === undefined || value === null || String(value).trim() === '') return undefined;
  const parsed = Number(String(value).replace(/,/g, ''));
  if (!Number.isFinite(parsed) || parsed < 0) throw new AppError(`Row ${rowNumber}: ${field} must be a positive number`, 400, 'VALIDATION');
  return money(parsed);
}

router.get('/template.csv', requirePermission('products.read'), (_req, res) => {
  const sample = [
    ['Tusker Lager 500ml', 48, 130, 250],
    ['Muratina (Fresh, 1 Litre)', 20, 150, 400],
    ['My own product', 12, 80, 160]
  ];
  const csv = [TEMPLATE_HEADER, ...sample.map(row => row.map(csvCell).join(','))].join('\r\n') + '\r\n';
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="elytepos-opening-stock-template.csv"').send('\uFEFF' + csv);
});

router.get('/export.csv', requirePermission('products.read'), (_req, res) => {
  const products = all('SELECT name, sku, stock_quantity, cost_price, selling_price FROM products WHERE is_active = 1 ORDER BY name');
  const csv = [EXPORT_HEADER, ...products.map(product => [
    product.name, product.sku, product.stock_quantity, product.cost_price, product.selling_price
  ].map(csvCell).join(','))].join('\r\n') + '\r\n';
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="elytepos-products.csv"').send('\uFEFF' + csv);
});

router.post('/import', requirePermission('products.write'), asyncHandler(async (req, res) => {
  const { rows, mode = 'set', replaceCatalogue = false } = req.body || {};
  if (!Array.isArray(rows) || rows.length === 0) throw new AppError('Upload at least one product row', 400, 'VALIDATION');
  if (rows.length > 5000) throw new AppError('A maximum of 5000 rows can be imported at once', 400, 'VALIDATION');
  if (!['set', 'add'].includes(mode)) throw new AppError('Invalid stock mode', 400, 'VALIDATION');
  const branchId = resolveBranch(req, req.body.branch_id);

  const branchStockOf = (productId) => get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', productId, branchId)?.quantity ?? 0;
  const putBranchStock = (productId, quantity) => {
    run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
      branchId, productId, quantity, new Date().toISOString());
    syncProductStock(productId);
  };

  const now = new Date().toISOString();
  const result = transaction(() => {
    let created = 0;
    let updated = 0;
    let deactivated = 0;
    const errors = [];

    if (replaceCatalogue) {
      deactivated = run('UPDATE products SET is_active = 0, updated_at = ? WHERE is_active = 1', now).changes;
    }

    const categories = new Map(
      all('SELECT id, name FROM categories').map(category => [category.name.toLowerCase(), category.id])
    );
    const getCategoryId = (name) => {
      if (!name) return null;
      const key = String(name).trim().toLowerCase();
      if (!key) return null;
      if (categories.has(key)) return categories.get(key);
      const insert = run('INSERT INTO categories (name, description, sort_order, is_active, created_at, updated_at) VALUES (?, "", 999, 1, ?, ?)',
        String(name).trim(), now, now);
      const id = Number(insert.lastInsertRowid);
      categories.set(key, id);
      return id;
    };

    get('INSERT INTO counters (key, value) VALUES (?, 0) ON CONFLICT(key) DO NOTHING', 'import_sku');
    let skuSequence = get("SELECT value FROM counters WHERE key = 'import_sku'").value;
    const nextSku = () => {
      skuSequence += 1;
      return `IMP-${String(skuSequence).padStart(5, '0')}`;
    };

    rows.forEach((row, index) => {
      const rowNumber = index + 1;
      let name = String(row.name ?? '').trim();
      try {
        const quantity = optionalNumber(row.quantity, 'quantity', rowNumber);
        const cost = optionalNumber(row.cost_price, 'cost_price', rowNumber);
        const price = optionalNumber(row.selling_price, 'selling_price', rowNumber);
        const reorderLevel = optionalNumber(row.reorder_level, 'reorder_level', rowNumber);
        const reorderQty = optionalNumber(row.reorder_quantity, 'reorder_quantity', rowNumber);
        const categoryId = getCategoryId(row.category);
        const unit = row.unit ? String(row.unit).trim() : undefined;
        const sku = row.sku ? String(row.sku).trim() : undefined;
        const imageUrl = row.image_url !== undefined && row.image_url !== null ? String(row.image_url).trim() : undefined;
        const isPortioned = row.is_portioned !== undefined && row.is_portioned !== null ? (asBool(row.is_portioned) ? 1 : 0) : undefined;
        const portionsJson = row.portions !== undefined && row.portions !== null ? JSON.stringify(validatePortions(row.portions)) : undefined;

        let product = null;
        if (sku) product = get('SELECT * FROM products WHERE sku = ? AND is_active = 1', sku);
        if (!product && name) product = get('SELECT * FROM products WHERE name = ? COLLATE NOCASE AND is_active = 1', name);
        if (!product && !name) throw new AppError('Product name is required', 400, 'VALIDATION');
        if (!name) name = product.name;

        if (product) {
          const sets = [];
          const params = [];
          const set = (column, value) => { if (value !== undefined) { sets.push(`${column} = ?`); params.push(value); } };
          set('cost_price', cost);
          set('selling_price', price);
          set('reorder_level', reorderLevel);
          set('reorder_quantity', reorderQty);
          set('unit', unit);
          set('image_url', imageUrl);
          set('is_portioned', isPortioned);
          set('portions', portionsJson);
          if (categoryId) set('category_id', categoryId);

          const current = branchStockOf(product.id);
          const newQty = quantity !== undefined ? (mode === 'add' ? current + quantity : quantity) : current;
          if (sets.length) {
            sets.push('updated_at = ?');
            params.push(now, product.id);
            run(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`, ...params);
          }
          if (quantity !== undefined && newQty !== current) {
            putBranchStock(product.id, newQty);
            const delta = newQty - current;
            run(
              `INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              product.id, delta > 0 ? 'RECEIPT' : 'ADJUSTMENT', delta, newQty,
              cost ?? product.cost_price, `IMPORT-${Date.now()}`, 'Opening stock import', req.user.id, branchId, now
            );
          }
          updated++;
        } else {
          const finalSku = sku || nextSku();
          const clash = get('SELECT id FROM products WHERE sku = ?', finalSku);
          if (clash) throw new AppError(`SKU ${finalSku} is already used`, 409, 'DUPLICATE');
          const insert = run(
            `INSERT INTO products (sku, barcode, name, category_id, supplier_id, unit, cost_price, selling_price,
              stock_quantity, reorder_level, reorder_quantity, track_stock, is_active, description, image_url,
              is_portioned, portions, created_at, updated_at)
             VALUES (?, '', ?, ?, NULL, ?, ?, ?, ?, ?, ?, 1, 1, '', ?, ?, ?, ?, ?)`,
            finalSku, name, categoryId, unit || 'pcs', cost ?? 0, price ?? 0, 0,
            reorderLevel ?? 0, reorderQty ?? 0, imageUrl ?? '', isPortioned ?? 0, portionsJson ?? '[]', now, now
          );
          const productId = Number(insert.lastInsertRowid);
          if (quantity) {
            putBranchStock(productId, quantity);
            run(
              `INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
               VALUES (?, 'RECEIPT', ?, ?, ?, ?, ?, ?, ?, ?)`,
              productId, quantity, quantity, cost ?? 0, `IMPORT-${Date.now()}`, 'Opening stock import', req.user.id, branchId, now
            );
          }
          created++;
        }
      } catch (error) {
        errors.push({ row: rowNumber, name, message: error.message });
      }
    });

    run('UPDATE counters SET value = ? WHERE key = ?', skuSequence, 'import_sku');
    return { created, updated, deactivated, errors };
  });

  audit(req.user, 'IMPORT_PRODUCTS', 'products', 'import',
    `${result.created} created, ${result.updated} updated, ${result.deactivated} deactivated, ${result.errors.length} errors (${mode})`);

  res.json({
    success: true,
    message: `Imported ${result.created} new and updated ${result.updated} existing products`,
    data: result
  });
}));

router.get('/:id', requirePermission('products.read'), asyncHandler(async (req, res) => {
  const product = get(`${SELECT} WHERE p.id = ?`, req.params.id);
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
  res.json({ success: true, data: formatProduct(product) });
}));

router.post('/', requirePermission('products.write'), asyncHandler(async (req, res) => {
  const values = validateProduct(req.body || {});
  const now = new Date().toISOString();
  const exists = get('SELECT id FROM products WHERE sku = ?', values.sku);
  if (exists) throw new AppError(`SKU ${values.sku} is already in use`, 409, 'DUPLICATE');

  const result = run(
    `INSERT INTO products (sku, barcode, name, category_id, supplier_id, unit, cost_price, selling_price,
      stock_quantity, reorder_level, reorder_quantity, track_stock, is_active, description, image_url,
      is_portioned, portions, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    values.sku, values.barcode ?? '', values.name, values.category_id ?? null, values.supplier_id ?? null,
    values.unit ?? 'pcs', values.cost_price ?? 0, values.selling_price ?? 0, values.stock_quantity ?? 0,
    values.reorder_level ?? 0, values.reorder_quantity ?? 0, values.track_stock ?? 1,
    values.is_active ?? 1, values.description ?? '', values.image_url ?? '',
    values.is_portioned ?? 0, values.portions ?? '[]', now, now
  );
  const id = Number(result.lastInsertRowid);
  const branchId = resolveBranch(req, req.body.branch_id);
  if (values.stock_quantity) {
    run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
      branchId, id, values.stock_quantity, now);
    run(`INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
         VALUES (?, 'RECEIPT', ?, ?, ?, 'OPENING STOCK', 'Initial stock on product creation', ?, ?, ?)`,
      id, values.stock_quantity, values.stock_quantity, values.cost_price ?? 0, req.user.id, branchId, now);
    syncProductStock(id);
  }
  audit(req.user, 'CREATE', 'products', id, values.name);
  res.status(201).json({ success: true, data: formatProduct(get(`${SELECT} WHERE p.id = ?`, id)) });
}));

router.put('/:id', requirePermission('products.write'), asyncHandler(async (req, res) => {
  const product = get('SELECT * FROM products WHERE id = ?', req.params.id);
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
  const values = validateProduct(req.body || {}, true);
  if (values.sku && values.sku !== product.sku) {
    const clash = get('SELECT id FROM products WHERE sku = ? AND id <> ?', values.sku, product.id);
    if (clash) throw new AppError(`SKU ${values.sku} is already in use`, 409, 'DUPLICATE');
  }
  const entries = Object.entries(values).filter(([column]) => column !== 'stock_quantity');
  if (entries.length) {
    const sets = entries.map(([column]) => `${column} = ?`).join(', ');
    run(`UPDATE products SET ${sets}, updated_at = ? WHERE id = ?`, ...entries.map(([, value]) => value), new Date().toISOString(), product.id);
  }
  if (values.stock_quantity !== undefined) {
    const branchId = resolveBranch(req, req.body.branch_id);
    const current = get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', product.id, branchId)?.quantity ?? 0;
    const delta = Number(values.stock_quantity) - current;
    run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
      branchId, product.id, Number(values.stock_quantity), new Date().toISOString());
    syncProductStock(product.id);
    if (delta !== 0) {
      run(`INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        product.id, delta > 0 ? 'RECEIPT' : 'ADJUSTMENT', delta, Number(values.stock_quantity),
        product.cost_price, 'PRODUCT EDIT', 'Stock corrected on product edit', req.user.id, branchId, new Date().toISOString());
    }
  }
  audit(req.user, 'UPDATE', 'products', product.id, req.body?.name || product.name);
  res.json({ success: true, data: formatProduct(get(`${SELECT} WHERE p.id = ?`, product.id)) });
}));

router.delete('/:id', requirePermission('products.delete'), asyncHandler(async (req, res) => {
  const product = get('SELECT * FROM products WHERE id = ?', req.params.id);
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
  run('UPDATE products SET is_active = 0, updated_at = ? WHERE id = ?', new Date().toISOString(), product.id);
  audit(req.user, 'DEACTIVATE', 'products', product.id, product.name);
  res.json({ success: true, message: `${product.name} was deactivated` });
}));

export default router;
