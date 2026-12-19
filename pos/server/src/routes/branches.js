import { Router } from 'express';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, asBool } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get('/', requirePermission('branches.read'), (_req, res) => {
  const rows = all(
    `SELECT b.*,
            (SELECT COUNT(*) FROM users u WHERE u.branch_id = b.id AND u.is_active = 1) AS user_count,
            (SELECT COALESCE(SUM(bs.quantity), 0) FROM branch_stock bs WHERE bs.branch_id = b.id) AS stock_units,
            (SELECT COUNT(*) FROM branch_stock bs WHERE bs.branch_id = b.id AND bs.quantity > 0) AS stock_products
     FROM branches b ORDER BY b.is_main DESC, b.name`
  );
  res.json({ success: true, data: rows });
});

router.post('/', requirePermission('branches.write'), asyncHandler(async (req, res) => {
  const { name, code = '', address = '', phone = '', is_active = 1 } = req.body || {};
  if (!name) throw new AppError('Branch name is required', 400, 'VALIDATION');
  if (get('SELECT id FROM branches WHERE name = ? COLLATE NOCASE', name)) throw new AppError('Branch name already exists', 409, 'DUPLICATE');
  if (code && get('SELECT id FROM branches WHERE code = ? COLLATE NOCASE', code)) throw new AppError('Branch code already exists', 409, 'DUPLICATE');

  const now = new Date().toISOString();
  const result = run(
    `INSERT INTO branches (name, code, is_main, address, phone, is_active, created_at, updated_at)
     VALUES (?, ?, 0, ?, ?, ?, ?, ?)`,
    name, code || null, address, phone, asBool(is_active, true) ? 1 : 0, now, now
  );
  const id = Number(result.lastInsertRowid);
  audit(req.user, 'CREATE', 'branches', id, name);
  res.status(201).json({ success: true, data: get('SELECT * FROM branches WHERE id = ?', id) });
}));

router.put('/:id', requirePermission('branches.write'), asyncHandler(async (req, res) => {
  const branch = get('SELECT * FROM branches WHERE id = ?', req.params.id);
  if (!branch) throw new AppError('Branch not found', 404, 'NOT_FOUND');
  const { name = branch.name, code = branch.code, address = branch.address, phone = branch.phone,
          is_active = branch.is_active } = req.body || {};
  if (!name) throw new AppError('Branch name is required', 400, 'VALIDATION');
  const clash = get('SELECT id FROM branches WHERE name = ? COLLATE NOCASE AND id <> ?', name, branch.id);
  if (clash) throw new AppError('Branch name already exists', 409, 'DUPLICATE');
  if (branch.is_main && !asBool(is_active, true)) throw new AppError('The main branch cannot be deactivated', 400, 'MAIN_BRANCH');

  run(`UPDATE branches SET name = ?, code = ?, address = ?, phone = ?, is_active = ?, updated_at = ? WHERE id = ?`,
    name, code || null, address, phone, asBool(is_active, true) ? 1 : 0, new Date().toISOString(), branch.id);
  audit(req.user, 'UPDATE', 'branches', branch.id, name);
  res.json({ success: true, data: get('SELECT * FROM branches WHERE id = ?', branch.id) });
}));

router.delete('/:id', requirePermission('branches.write'), asyncHandler(async (req, res) => {
  const branch = get('SELECT * FROM branches WHERE id = ?', req.params.id);
  if (!branch) throw new AppError('Branch not found', 404, 'NOT_FOUND');
  if (branch.is_main) throw new AppError('The main branch cannot be deleted', 409, 'MAIN_BRANCH');
  const blockers = {
    users: get('SELECT COUNT(*) c FROM users WHERE branch_id = ?', branch.id).c,
    sales: get('SELECT COUNT(*) c FROM sales WHERE branch_id = ?', branch.id).c,
    stock: get('SELECT COALESCE(SUM(quantity),0) s FROM branch_stock WHERE branch_id = ?', branch.id).s
  };
  if (blockers.users || blockers.sales || blockers.stock > 0) {
    throw new AppError('Move users, sales and stock out of this branch before deleting it', 409, 'BRANCH_IN_USE');
  }
  run('DELETE FROM branch_stock WHERE branch_id = ?', branch.id);
  run('DELETE FROM branches WHERE id = ?', branch.id);
  audit(req.user, 'DELETE', 'branches', branch.id, branch.name);
  res.json({ success: true, message: `${branch.name} was deleted` });
}));

export default router;
