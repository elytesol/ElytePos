import { Router } from 'express';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission, canManageAllBranches } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination, parseBoundary, money } from '../utils/http.js';
import { activeShift } from './shifts.js';
import { getSettings } from '../utils/settings.js';
import { getEdition } from '../config/edition.js';

const router = Router();
router.use(requireAuth);

export const EXPENSE_CATEGORIES = [
  'Transport & Fuel',
  'Utilities',
  'Supplies & Packaging',
  'Staff & Wages',
  'Maintenance',
  'Rent',
  'M-Pesa Charges',
  'Other'
];
const METHODS = ['CASH', 'MPESA', 'BANK', 'OTHER'];

router.get('/categories', requirePermission('expenses.read'), (_req, res) => {
  res.json({ success: true, data: EXPENSE_CATEGORIES, methods: METHODS });
});

router.get('/', requirePermission('expenses.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const clauses = [];
  const params = [];
  if (req.query.shift_id) { clauses.push('e.shift_id = ?'); params.push(req.query.shift_id); }
  if (req.query.category) { clauses.push('e.category = ?'); params.push(req.query.category); }
  if (req.query.method) { clauses.push('e.method = ?'); params.push(req.query.method); }
  if (req.query.user_id) { clauses.push('e.user_id = ?'); params.push(req.query.user_id); }
  if (!canManageAllBranches(req)) { clauses.push('e.user_id = ?'); params.push(req.user.id); }
  else if (req.query.branch_id && req.query.branch_id !== 'all') { clauses.push('e.branch_id = ?'); params.push(req.query.branch_id); }
  const from = parseBoundary(req.query.from, false, req.query.from_time);
  const to = parseBoundary(req.query.to, true, req.query.to_time);
  if (from) { clauses.push('e.created_at >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('e.created_at <= ?'); params.push(to.toISOString()); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS c FROM expenses e ${where}`, ...params).c;
  const sum = get(`SELECT COALESCE(SUM(amount),0) AS total FROM expenses e ${where}`, ...params).total;
  const rows = all(
    `SELECT e.*, u.full_name AS recorded_by, b.name AS branch_name
     FROM expenses e JOIN users u ON u.id = e.user_id LEFT JOIN branches b ON b.id = e.branch_id
     ${where} ORDER BY e.created_at DESC LIMIT ? OFFSET ?`,
    ...params, limit, offset
  );
  res.json({ success: true, data: rows, totals: { total: money(sum) }, pagination: { page, limit, total } });
}));

router.post('/', requirePermission('expenses.write'), asyncHandler(async (req, res) => {
  const { shift_id, category = 'Other', description = '', amount, method = 'CASH', reference = '' } = req.body || {};
  const value = money(Number(amount));
  if (!(value > 0)) throw new AppError('Expense amount must be greater than zero', 400, 'VALIDATION');
  if (!METHODS.includes(method)) throw new AppError('Invalid payment method', 400, 'VALIDATION');
  if (method === 'MPESA' && !String(reference || '').trim()) throw new AppError('M-Pesa expenses require a reference number', 400, 'VALIDATION');

  const settings = getSettings();
  const requireShift = ['1', 'true', 'yes'].includes(String(settings.requireShift ?? process.env.ELYTEPOS_REQUIRE_SHIFT ?? getEdition().requireShift ?? 'false').toLowerCase());
  const shift = shift_id
    ? get("SELECT * FROM shifts WHERE id = ? AND status = 'OPEN'", shift_id)
    : activeShift(req.user.id, req.auth.branchId);
  if (requireShift && !shift) throw new AppError('Start a shift before recording expenses', 409, 'NO_OPEN_SHIFT');
  if (!canManageAllBranches(req) && shift.user_id !== req.user.id) {
    throw new AppError('You can only record expenses on your own shift', 403, 'FORBIDDEN');
  }

  const result = run(
    `INSERT INTO expenses (shift_id, user_id, branch_id, category, description, amount, method, reference, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    shift.id, req.user.id, shift.branch_id, category, description, value, method, reference, new Date().toISOString()
  );
  audit(req.user, 'EXPENSE', 'expenses', Number(result.lastInsertRowid),
    `${category}: ${value} via ${method}${reference ? ` (${reference})` : ''}`);
  res.status(201).json({
    success: true,
    message: 'Expense recorded',
    data: get('SELECT * FROM expenses WHERE id = ?', Number(result.lastInsertRowid))
  });
}));

router.delete('/:id', requirePermission('expenses.write'), asyncHandler(async (req, res) => {
  const expense = get('SELECT * FROM expenses WHERE id = ?', req.params.id);
  if (!expense) throw new AppError('Expense not found', 404, 'NOT_FOUND');
  if (!canManageAllBranches(req) && expense.user_id !== req.user.id) {
    throw new AppError('You can only remove your own expenses', 403, 'FORBIDDEN');
  }
  run('DELETE FROM expenses WHERE id = ?', expense.id);
  audit(req.user, 'DELETE_EXPENSE', 'expenses', expense.id, `${expense.category}: ${expense.amount}`);
  res.json({ success: true, message: 'Expense removed' });
}));

export default router;
