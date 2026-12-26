import { Router } from 'express';
import dayjs from 'dayjs';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission, canManageAllBranches, resolveBranch } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination, parseBoundary, money } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

export function activeShift(userId, branchId) {
  return get(
    `SELECT * FROM shifts WHERE status = 'OPEN' AND user_id = ? AND branch_id = ? ORDER BY id DESC LIMIT 1`,
    userId, branchId
  ) || null;
}

function stockSnapshot(branchId) {
  return all(
    `SELECT p.id, p.name, p.sku, p.unit, p.cost_price, p.selling_price, p.reorder_level,
            COALESCE(bs.quantity, 0) AS quantity
     FROM products p
     LEFT JOIN branch_stock bs ON bs.product_id = p.id AND bs.branch_id = ?
     WHERE p.is_active = 1
     ORDER BY p.name`,
    branchId
  );
}

function snapshotSummary(rows) {
  return {
    products: rows.length,
    units: money(rows.reduce((sum, row) => sum + (Number(row.quantity) > 0 ? Number(row.quantity) : 0), 0)),
    costValue: money(rows.reduce((sum, row) => sum + (Number(row.quantity) > 0 ? row.quantity * row.cost_price : 0), 0)),
    retailValue: money(rows.reduce((sum, row) => sum + (Number(row.quantity) > 0 ? row.quantity * row.selling_price : 0), 0))
  };
}

function buildReport(shift) {
  const end = shift.ended_at || new Date().toISOString();
  const start = shift.started_at;
  const branchId = shift.branch_id;
  const userId = shift.user_id;

  const sales = get(
    `SELECT COUNT(*) AS transactions, COALESCE(SUM(total),0) AS revenue,
            COALESCE(SUM(profit),0) AS profit, COALESCE(AVG(total),0) AS avg_basket
     FROM sales
     WHERE status = 'COMPLETED' AND branch_id = ? AND user_id = ? AND sale_date >= ? AND sale_date <= ?`,
    branchId, userId, start, end
  );
  const payments = all(
    `SELECT sp.method, COALESCE(SUM(sp.amount),0) AS amount, COUNT(*) AS count
     FROM sale_payments sp JOIN sales s ON s.id = sp.sale_id
     WHERE s.status = 'COMPLETED' AND s.branch_id = ? AND s.user_id = ? AND s.sale_date >= ? AND s.sale_date <= ?
     GROUP BY sp.method ORDER BY amount DESC`,
    branchId, userId, start, end
  ).map(row => ({ ...row, amount: money(row.amount) }));

  const expenseRows = all('SELECT * FROM expenses WHERE shift_id = ? ORDER BY created_at DESC', shift.id);
  const expenseTotal = money(expenseRows.reduce((sum, row) => sum + Number(row.amount), 0));
  const expensesByCategory = {};
  const expensesByMethod = {};
  for (const row of expenseRows) {
    expensesByCategory[row.category] = money((expensesByCategory[row.category] || 0) + Number(row.amount));
    expensesByMethod[row.method] = money((expensesByMethod[row.method] || 0) + Number(row.amount));
  }

  const opening = (() => { try { return JSON.parse(shift.opening_stock || '[]'); } catch { return []; } })();
  const closing = shift.status === 'CLOSED'
    ? (() => { try { return JSON.parse(shift.closing_stock || '[]'); } catch { return []; } })()
    : stockSnapshot(branchId);
  const closingMap = new Map(closing.map(row => [row.id, row]));
  const openingMap = new Map(opening.map(row => [row.id, row]));

  const sold = all(
    `SELECT si.product_id, SUM(si.quantity) AS quantity, SUM(si.line_total) AS revenue
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'COMPLETED' AND s.branch_id = ? AND s.user_id = ? AND s.sale_date >= ? AND s.sale_date <= ?
     GROUP BY si.product_id`,
    branchId, userId, start, end
  );
  const soldMap = new Map(sold.map(row => [row.product_id, row]));

  const movements = all(
    `SELECT sm.product_id, sm.type, SUM(sm.quantity) AS quantity
     FROM stock_movements sm
     WHERE sm.branch_id = ? AND sm.created_at >= ? AND sm.created_at <= ? AND sm.type NOT IN ('SALE')
     GROUP BY sm.product_id, sm.type`,
    branchId, start, end
  );

  const stock = closing.map(row => ({
    ...row,
    opening_quantity: openingMap.has(row.id) ? openingMap.get(row.id).quantity : 0,
    sold_quantity: soldMap.has(row.id) ? soldMap.get(row.id).quantity : 0,
    sold_revenue: soldMap.has(row.id) ? soldMap.get(row.id).revenue : 0,
    other_movements: movements.filter(m => m.product_id === row.id).map(m => ({ type: m.type, quantity: m.quantity }))
  }));

  const revenue = money(sales.revenue);
  return {
    shift: {
      ...shift,
      duration_minutes: dayjs(end).diff(dayjs(start), 'minute'),
      cashier: get('SELECT full_name, username FROM users WHERE id = ?', userId),
      branch_name: get('SELECT name FROM branches WHERE id = ?', branchId)?.name || null
    },
    collections: {
      revenue,
      transactions: sales.transactions,
      avgBasket: money(sales.avg_basket),
      profit: money(sales.profit),
      payments,
      cash: payments.find(p => p.method === 'CASH')?.amount || 0,
      mpesa: payments.find(p => p.method === 'MPESA')?.amount || 0,
      other: money(payments.filter(p => !['CASH', 'MPESA'].includes(p.method)).reduce((sum, p) => sum + p.amount, 0))
    },
    expenses: {
      total: expenseTotal,
      byCategory: expensesByCategory,
      byMethod: expensesByMethod,
      items: expenseRows
    },
    netCollection: money(revenue - expenseTotal),
    stock: {
      openingSummary: snapshotSummary(opening),
      closingSummary: snapshotSummary(closing),
      opening: opening,
      closing: stock
    }
  };
}

router.get('/current', requirePermission('shifts.read'), (req, res) => {
  const branchId = resolveBranch(req, req.query.branch_id) || req.auth.branchId;
  const shift = activeShift(req.user.id, branchId);
  if (!shift) return res.json({ success: true, data: null, message: 'No shift is currently open' });
  res.json({ success: true, data: buildReport(shift) });
});

router.get('/', requirePermission('shifts.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 50);
  const clauses = [];
  const params = [];
  const branchId = req.query.branch_id && canManageAllBranches(req)
    ? req.query.branch_id
    : (canManageAllBranches(req) ? null : req.auth.branchId);
  if (branchId && branchId !== 'all') { clauses.push('sh.branch_id = ?'); params.push(branchId); }
  if (req.query.user_id) { clauses.push('sh.user_id = ?'); params.push(req.query.user_id); }
  if (req.query.status) { clauses.push('sh.status = ?'); params.push(req.query.status); }
  const from = parseBoundary(req.query.from, false, req.query.from_time);
  const to = parseBoundary(req.query.to, true, req.query.to_time);
  if (from) { clauses.push('sh.started_at >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('sh.started_at <= ?'); params.push(to.toISOString()); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS c FROM shifts sh ${where}`, ...params).c;
  const rows = all(
    `SELECT sh.*, u.full_name AS cashier_name, u.username, b.name AS branch_name,
            (SELECT COALESCE(SUM(amount),0) FROM expenses e WHERE e.shift_id = sh.id) AS expenses_total
     FROM shifts sh JOIN users u ON u.id = sh.user_id LEFT JOIN branches b ON b.id = sh.branch_id
     ${where} ORDER BY sh.started_at DESC LIMIT ? OFFSET ?`,
    ...params, limit, offset
  );
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

router.get('/:id/report', requirePermission('shifts.read'), asyncHandler(async (req, res) => {
  const shift = get('SELECT * FROM shifts WHERE id = ?', req.params.id);
  if (!shift) throw new AppError('Shift not found', 404, 'NOT_FOUND');
  if (!canManageAllBranches(req) && (shift.user_id !== req.user.id || shift.branch_id !== req.auth.branchId)) {
    throw new AppError('You can only view your own shifts', 403, 'FORBIDDEN');
  }
  res.json({ success: true, data: buildReport(shift) });
}));

router.get('/:id/report/download', requirePermission('shifts.read'), asyncHandler(async (req, res) => {
  const shift = get('SELECT * FROM shifts WHERE id = ?', req.params.id);
  if (!shift) throw new AppError('Shift not found', 404, 'NOT_FOUND');
  if (!canManageAllBranches(req) && (shift.user_id !== req.user.id || shift.branch_id !== req.auth.branchId)) {
    throw new AppError('You can only download your own shift report', 403, 'FORBIDDEN');
  }
  const report = buildReport(shift);
  const rows = report.stock.closing.filter(row => {
    const qty = Number(row.quantity) || 0;
    const opening = Number(row.opening_quantity || 0);
    const sold = Number(row.sold_quantity || 0);
    const movements = (row.other_movements || []).reduce((sum, m) => sum + Number(m.quantity || 0), 0);
    const affected = opening > 0 || sold > 0 || movements !== 0 || (row.other_movements || []).length > 0;
    return qty > 0 && affected;
  });
  const cell = value => {
    const text = value === undefined || value === null ? '' : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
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
  const csv = '\uFEFF' + lines.join('\r\n') + '\r\n';
  const stamp = dayjs(shift.ended_at || shift.started_at).format('YYYYMMDD-HHmm');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="shift-${shift.id}-${stamp}.csv"`);
  res.send(csv);
}));

router.post('/start', requirePermission('shifts.write'), asyncHandler(async (req, res) => {
  const branchId = resolveBranch(req, req.body?.branch_id) || req.auth.branchId;
  const existing = activeShift(req.user.id, branchId);
  if (existing) throw new AppError('You already have an open shift. End it before starting a new one.', 409, 'SHIFT_OPEN');
  const now = new Date().toISOString();
  const snapshot = stockSnapshot(branchId);
  const openingCash = money(Number(req.body?.opening_cash) || 0);
  const result = run(
    `INSERT INTO shifts (user_id, branch_id, status, started_at, opening_cash, opening_stock, notes, created_at, updated_at)
     VALUES (?, ?, 'OPEN', ?, ?, ?, ?, ?, ?)`,
    req.user.id, branchId, now, openingCash, JSON.stringify(snapshot), req.body?.notes || '', now, now
  );
  audit(req.user, 'SHIFT_START', 'shifts', Number(result.lastInsertRowid), `Opening cash ${openingCash}`);
  res.status(201).json({ success: true, message: 'Shift started', data: buildReport(get('SELECT * FROM shifts WHERE id = ?', Number(result.lastInsertRowid))) });
}));

router.post('/:id/end', requirePermission('shifts.write'), asyncHandler(async (req, res) => {
  const shift = get('SELECT * FROM shifts WHERE id = ?', req.params.id);
  if (!shift) throw new AppError('Shift not found', 404, 'NOT_FOUND');
  if (shift.status !== 'OPEN') throw new AppError('This shift is already closed', 409, 'SHIFT_CLOSED');
  if (!canManageAllBranches(req) && shift.user_id !== req.user.id) {
    throw new AppError('You can only end your own shift', 403, 'FORBIDDEN');
  }
  const now = new Date().toISOString();
  const snapshot = stockSnapshot(shift.branch_id);
  run('UPDATE shifts SET status = ?, ended_at = ?, closing_cash = ?, closing_stock = ?, notes = ?, updated_at = ? WHERE id = ?',
    'CLOSED', now, req.body?.closing_cash !== undefined ? money(Number(req.body.closing_cash) || 0) : null,
    JSON.stringify(snapshot), req.body?.notes || shift.notes || '', now, shift.id);
  audit(req.user, 'SHIFT_END', 'shifts', shift.id, 'Shift closed and report generated');
  res.json({ success: true, message: 'Shift ended', data: buildReport(get('SELECT * FROM shifts WHERE id = ?', shift.id)) });
}));

export default router;
