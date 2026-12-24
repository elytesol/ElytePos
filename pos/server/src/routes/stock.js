import { Router } from 'express';
import dayjs from 'dayjs';
import { all, get, run, transaction, syncProductStock, audit } from '../db/database.js';
import { requireAuth, requirePermission, resolveBranch } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination, parseBoundary, money } from '../utils/http.js';
import { getStockValuation } from '../utils/valuation.js';

const router = Router();
router.use(requireAuth);

function allowNegative() {
  const row = get("SELECT value FROM settings WHERE key = 'allowNegativeStock'");
  try { return JSON.parse(row?.value || 'false') === true; } catch { return false; }
}

function branchStock(productId, branchId) {
  return get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', productId, branchId)?.quantity ?? 0;
}

function setBranchStock(productId, branchId, quantity) {
  run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
    branchId, productId, quantity, new Date().toISOString());
  syncProductStock(productId);
  return quantity;
}

function movement({ productId, branchId, toBranchId = null, type, quantity, balance, unitCost, reference, note, userId }) {
  run(
    `INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, to_branch_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    productId, type, quantity, balance, unitCost, reference, note, userId, branchId, toBranchId, new Date().toISOString()
  );
}

router.get('/movements', requirePermission('stock.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const clauses = [];
  const params = [];
  if (req.query.product_id) { clauses.push('sm.product_id = ?'); params.push(req.query.product_id); }
  if (req.query.type) { clauses.push('sm.type = ?'); params.push(req.query.type); }
  if (req.query.branch_id) { clauses.push('(sm.branch_id = ? OR sm.to_branch_id = ?)'); params.push(req.query.branch_id, req.query.branch_id); }
  const from = parseBoundary(req.query.from, false, req.query.from_time);
  const to = parseBoundary(req.query.to, true, req.query.to_time);
  if (from) { clauses.push('sm.created_at >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('sm.created_at <= ?'); params.push(to.toISOString()); }
  if (req.query.search) {
    clauses.push('(p.name LIKE ? OR sm.reference LIKE ?)');
    const term = `%${req.query.search}%`;
    params.push(term, term);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS c FROM stock_movements sm JOIN products p ON p.id = sm.product_id ${where}`, ...params).c;
  const rows = all(
    `SELECT sm.*, p.name AS product_name, p.sku, u.username, b.name AS branch_name, tb.name AS to_branch_name
     FROM stock_movements sm
     JOIN products p ON p.id = sm.product_id
     LEFT JOIN users u ON u.id = sm.user_id
     LEFT JOIN branches b ON b.id = sm.branch_id
     LEFT JOIN branches tb ON tb.id = sm.to_branch_id
     ${where}
     ORDER BY sm.created_at DESC, sm.id DESC LIMIT ? OFFSET ?`,
    ...params, limit, offset
  );
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

router.get('/low-stock', requirePermission('stock.read'), asyncHandler(async (req, res) => {
  const branchId = req.query.branch_id || req.auth.branchId;
  const rows = all(
    `SELECT p.id, p.name, p.sku, bs.quantity AS stock_quantity, p.reorder_level, p.reorder_quantity,
            p.cost_price, p.selling_price, p.unit, c.name AS category_name, b.name AS branch_name,
            ROUND((p.reorder_level - bs.quantity) * 1.0 / NULLIF(p.reorder_level, 0) * 100, 1) AS severity
     FROM branch_stock bs
     JOIN products p ON p.id = bs.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN branches b ON b.id = bs.branch_id
     WHERE p.is_active = 1 AND p.track_stock = 1 AND bs.branch_id = ? AND bs.quantity <= p.reorder_level
     ORDER BY (bs.quantity - p.reorder_level) ASC, p.name`,
    branchId
  );
  res.json({ success: true, data: rows });
}));

router.get('/reorder-suggestions', requirePermission('stock.read'), asyncHandler(async (req, res) => {
  const branchId = req.query.branch_id || req.auth.branchId;
  const rows = all(
    `SELECT p.id, p.name, p.sku, bs.quantity AS stock_quantity, p.reorder_level, p.reorder_quantity,
            p.cost_price, p.unit, c.name AS category_name, b.name AS branch_name,
            s.id AS supplier_id, s.name AS supplier_name, MAX(sm.created_at) AS last_received
     FROM branch_stock bs
     JOIN products p ON p.id = bs.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN branches b ON b.id = bs.branch_id
     LEFT JOIN suppliers s ON s.id = p.supplier_id
     LEFT JOIN stock_movements sm ON sm.product_id = p.id AND sm.branch_id = bs.branch_id AND sm.type = 'RECEIPT'
     WHERE p.is_active = 1 AND p.track_stock = 1 AND bs.branch_id = ? AND bs.quantity <= p.reorder_level
     GROUP BY p.id
     ORDER BY (bs.quantity - p.reorder_level) ASC, p.name`,
    branchId
  ).map(row => ({
    ...row,
    suggestedQuantity: row.reorder_quantity || Math.max(1, row.reorder_level * 2 - row.stock_quantity),
    estimatedCost: money((row.reorder_quantity || row.reorder_level) * row.cost_price)
  }));
  res.json({ success: true, data: rows });
}));

router.get('/valuation', requirePermission('stock.read'), asyncHandler(async (req, res) => {
  const branchId = req.query.branch_id || null;
  res.json({ success: true, data: getStockValuation(branchId) });
}));

router.get('/transfers', requirePermission('transfers.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const clauses = ["sm.type IN ('TRANSFER_OUT', 'TRANSFER_IN')"];
  const params = [];
  if (req.query.reference) { clauses.push('sm.reference = ?'); params.push(req.query.reference); }
  if (req.query.branch_id) { clauses.push('(sm.branch_id = ? OR sm.to_branch_id = ?)'); params.push(req.query.branch_id, req.query.branch_id); }
  const from = parseBoundary(req.query.from, false, req.query.from_time);
  const to = parseBoundary(req.query.to, true, req.query.to_time);
  if (from) { clauses.push('sm.created_at >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('sm.created_at <= ?'); params.push(to.toISOString()); }
  const where = `WHERE ${clauses.join(' AND ')}`;
  const total = get(`SELECT COUNT(*) AS c FROM stock_movements sm ${where}`, ...params).c;
  const rows = all(
    `SELECT sm.*, p.name AS product_name, p.sku, b.name AS from_branch_name, tb.name AS to_branch_name, u.username
     FROM stock_movements sm
     JOIN products p ON p.id = sm.product_id
     LEFT JOIN branches b ON b.id = sm.branch_id
     LEFT JOIN branches tb ON tb.id = sm.to_branch_id
     LEFT JOIN users u ON u.id = sm.user_id
     ${where} ORDER BY sm.created_at DESC, sm.id DESC LIMIT ? OFFSET ?`,
    ...params, limit, offset
  );
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

router.post('/receive', requirePermission('stock.write'), asyncHandler(async (req, res) => {
  const { product_id, quantity, unit_cost, supplier_id, reference = '', note = '', selling_price } = req.body || {};
  const qty = Number(quantity);
  if (!product_id || !Number.isFinite(qty) || qty <= 0) {
    throw new AppError('A product and a positive quantity are required', 400, 'VALIDATION');
  }
  const product = get('SELECT * FROM products WHERE id = ?', product_id);
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
  const branchId = resolveBranch(req, req.body.branch_id);

  const cost = unit_cost !== undefined && unit_cost !== '' ? Number(unit_cost) : product.cost_price;
  if (!Number.isFinite(cost) || cost < 0) throw new AppError('Invalid unit cost', 400, 'VALIDATION');
  let newPrice = product.selling_price;
  if (selling_price !== undefined && selling_price !== '') {
    newPrice = Number(selling_price);
    if (!Number.isFinite(newPrice) || newPrice < 0) throw new AppError('Invalid selling price', 400, 'VALIDATION');
  }

  const result = transaction(() => {
    const current = branchStock(product.id, branchId);
    const newQty = current + qty;
    const totalOldCost = current * product.cost_price;
    const weightedCost = newQty > 0 ? (totalOldCost + qty * cost) / newQty : cost;
    const now = new Date().toISOString();
    run('UPDATE products SET cost_price = ?, selling_price = ?, updated_at = ? WHERE id = ?',
      money(weightedCost), money(newPrice), now, product.id);
    setBranchStock(product.id, branchId, newQty);
    movement({
      productId: product.id, branchId, type: 'RECEIPT', quantity: qty, balance: newQty,
      unitCost: money(cost), reference: reference || 'STOCK RECEIPT',
      note: [note, newPrice !== product.selling_price ? `New selling price ${money(newPrice)}` : ''].filter(Boolean).join(' · '),
      userId: req.user.id
    });
    return { newQty, newPrice };
  });

  audit(req.user, 'STOCK_RECEIPT', 'products', product.id,
    `${qty} ${product.unit} of ${product.name} at ${req.auth.branchName || branchId}${result.newPrice !== product.selling_price ? ` · price ${money(result.newPrice)}` : ''}`);
  res.status(201).json({
    success: true,
    message: `${qty} ${product.unit} of ${product.name} received`,
    data: { stock_quantity: result.newQty, selling_price: result.newPrice }
  });
}));

router.post('/adjust', requirePermission('stock.adjust'), asyncHandler(async (req, res) => {
  const { product_id, quantity, new_quantity, note = '', reference = '' } = req.body || {};
  const product = get('SELECT * FROM products WHERE id = ?', product_id);
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
  const branchId = resolveBranch(req, req.body.branch_id);
  const current = branchStock(product.id, branchId);

  let delta;
  if (new_quantity !== undefined && new_quantity !== '') delta = Number(new_quantity) - current;
  else delta = Number(quantity);
  if (!Number.isFinite(delta) || delta === 0) throw new AppError('A non-zero adjustment is required', 400, 'VALIDATION');

  const newQty = current + delta;
  if (newQty < 0 && !allowNegative()) throw new AppError('Adjustment would make stock negative', 400, 'NEGATIVE_STOCK');

  transaction(() => {
    setBranchStock(product.id, branchId, newQty);
    movement({
      productId: product.id, branchId, type: 'ADJUSTMENT', quantity: delta, balance: newQty,
      unitCost: product.cost_price, reference: reference || 'STOCK ADJUSTMENT', note, userId: req.user.id
    });
  });

  audit(req.user, 'STOCK_ADJUST', 'products', product.id, `${delta > 0 ? '+' : ''}${delta} ${product.unit} — ${note}`);
  res.status(201).json({ success: true, message: 'Stock adjusted', data: { stock_quantity: newQty } });
}));

router.post('/bulk-receive', requirePermission('stock.write'), asyncHandler(async (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0) throw new AppError('At least one item is required', 400, 'VALIDATION');
  const branchId = resolveBranch(req, req.body.branch_id);
  const supplier = req.body.supplier_id || null;
  const reference = req.body.reference || `GRN-${dayjs().format('YYYYMMDD-HHmm')}`;

  const result = transaction(() => {
    let count = 0;
    for (const item of items) {
      const qty = Number(item.quantity);
      const product = get('SELECT * FROM products WHERE id = ?', item.product_id);
      if (!product || !Number.isFinite(qty) || qty <= 0) continue;
      const cost = Number(item.unit_cost) || product.cost_price;
      const current = branchStock(product.id, branchId);
      const newQty = current + qty;
      const weightedCost = newQty > 0 ? (current * product.cost_price + qty * cost) / newQty : cost;
      let price = product.selling_price;
      if (item.selling_price !== undefined && item.selling_price !== '') price = Number(item.selling_price) || price;
      run('UPDATE products SET cost_price = ?, selling_price = ?, updated_at = ? WHERE id = ?',
        money(weightedCost), money(price), new Date().toISOString(), product.id);
      setBranchStock(product.id, branchId, newQty);
      movement({
        productId: product.id, branchId, type: 'RECEIPT', quantity: qty, balance: newQty,
        unitCost: money(cost), reference, note: item.note || 'Bulk stock receipt', userId: req.user.id
      });
      count++;
    }
    return count;
  });
  audit(req.user, 'BULK_RECEIPT', 'stock', reference, `${result} lines received`);
  res.status(201).json({ success: true, message: `${result} product lines received`, data: { count: result, reference } });
}));

router.post('/transfer', requirePermission('transfers.write'), asyncHandler(async (req, res) => {
  const { product_id, from_branch_id, to_branch_id, quantity, note = '' } = req.body || {};
  const qty = Number(quantity);
  if (!product_id || !from_branch_id || !to_branch_id || !Number.isFinite(qty) || qty <= 0) {
    throw new AppError('Product, source branch, destination branch and a positive quantity are required', 400, 'VALIDATION');
  }
  if (Number(from_branch_id) === Number(to_branch_id)) throw new AppError('Choose two different branches', 400, 'VALIDATION');
  resolveBranch(req, from_branch_id);
  const from = get('SELECT * FROM branches WHERE id = ?', from_branch_id);
  const to = get('SELECT * FROM branches WHERE id = ?', to_branch_id);
  if (!from || !to) throw new AppError('Branch not found', 404, 'NOT_FOUND');
  if (!from.is_active || !to.is_active) throw new AppError('Both branches must be active', 400, 'INACTIVE_BRANCH');
  const product = get('SELECT * FROM products WHERE id = ?', product_id);
  if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');

  const current = branchStock(product.id, from.id);
  if (qty > current && !allowNegative()) {
    throw new AppError(`Only ${current} ${product.unit} available in ${from.name}`, 409, 'INSUFFICIENT_STOCK');
  }

  const reference = `TRF-${dayjs().format('YYYYMMDD-HHmmss')}`;
  transaction(() => {
    const sourceBalance = setBranchStock(product.id, from.id, current - qty);
    const destinationBalance = setBranchStock(product.id, to.id, branchStock(product.id, to.id) + qty);
    movement({
      productId: product.id, branchId: from.id, toBranchId: to.id, type: 'TRANSFER_OUT',
      quantity: -qty, balance: sourceBalance, unitCost: product.cost_price,
      reference, note: `Transfer to ${to.name}${note ? ` · ${note}` : ''}`, userId: req.user.id
    });
    movement({
      productId: product.id, branchId: to.id, toBranchId: to.id, type: 'TRANSFER_IN',
      quantity: qty, balance: destinationBalance, unitCost: product.cost_price,
      reference, note: `Transfer from ${from.name}${note ? ` · ${note}` : ''}`, userId: req.user.id
    });
  });

  audit(req.user, 'STOCK_TRANSFER', 'stock', product.id,
    `${qty} ${product.unit} of ${product.name} from ${from.name} to ${to.name}`);
  res.status(201).json({
    success: true,
    message: `${qty} ${product.unit} of ${product.name} transferred to ${to.name}`,
    data: { reference, fromBalance: current - qty, toBalance: branchStock(product.id, to.id) }
  });
}));

router.post('/bulk-transfer', requirePermission('transfers.write'), asyncHandler(async (req, res) => {
  const { from_branch_id, to_branch_id, items, note = '' } = req.body || {};
  if (!from_branch_id || !to_branch_id || Number(from_branch_id) === Number(to_branch_id)) {
    throw new AppError('Choose two different branches', 400, 'VALIDATION');
  }
  if (!Array.isArray(items) || items.length === 0) throw new AppError('Add at least one product to transfer', 400, 'VALIDATION');
  if (items.length > 1000) throw new AppError('A maximum of 1000 lines can be transferred at once', 400, 'VALIDATION');
  resolveBranch(req, from_branch_id);
  const from = get('SELECT * FROM branches WHERE id = ?', from_branch_id);
  const to = get('SELECT * FROM branches WHERE id = ?', to_branch_id);
  if (!from || !to) throw new AppError('Branch not found', 404, 'NOT_FOUND');
  if (!from.is_active || !to.is_active) throw new AppError('Both branches must be active', 400, 'INACTIVE_BRANCH');

  const reference = `TRF-${dayjs().format('YYYYMMDD-HHmmss')}`;
  const result = transaction(() => {
    const lines = [];
    const errors = [];
    items.forEach((item, index) => {
      const qty = Number(item.quantity);
      const product = get('SELECT * FROM products WHERE id = ?', item.product_id);
      if (!product) { errors.push({ row: index + 1, message: 'Product not found' }); return; }
      if (!Number.isFinite(qty) || qty <= 0) { errors.push({ row: index + 1, product: product.name, message: 'Quantity must be greater than zero' }); return; }
      const available = branchStock(product.id, from.id);
      if (qty > available && !allowNegative()) {
        errors.push({ row: index + 1, product: product.name, message: `Only ${available} ${product.unit} available` });
        return;
      }
      const sourceBalance = setBranchStock(product.id, from.id, available - qty);
      const destinationBalance = setBranchStock(product.id, to.id, branchStock(product.id, to.id) + qty);
      movement({
        productId: product.id, branchId: from.id, toBranchId: to.id, type: 'TRANSFER_OUT',
        quantity: -qty, balance: sourceBalance, unitCost: product.cost_price, reference,
        note: `Bulk transfer to ${to.name}${note ? ` · ${note}` : ''}${item.note ? ` · ${item.note}` : ''}`, userId: req.user.id
      });
      movement({
        productId: product.id, branchId: to.id, toBranchId: to.id, type: 'TRANSFER_IN',
        quantity: qty, balance: destinationBalance, unitCost: product.cost_price, reference,
        note: `Bulk transfer from ${from.name}${note ? ` · ${note}` : ''}${item.note ? ` · ${item.note}` : ''}`, userId: req.user.id
      });
      lines.push({ product_id: product.id, product_name: product.name, quantity: qty, fromBalance: sourceBalance, toBalance: destinationBalance });
    });
    return { lines, errors };
  });

  audit(req.user, 'BULK_TRANSFER', 'stock', reference,
    `${result.lines.length} products from ${from.name} to ${to.name}${note ? ` — ${note}` : ''}`);
  res.status(201).json({
    success: true,
    message: `${result.lines.length} products transferred to ${to.name}`,
    data: { reference, transferred: result.lines.length, lines: result.lines, errors: result.errors }
  });
}));

export default router;
