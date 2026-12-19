import { Router } from 'express';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, asBool } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const FIELDS = ['name', 'contact_person', 'phone', 'email', 'address', 'notes'];

router.get('/', requirePermission('suppliers.read'), (_req, res) => {
  const rows = all(`SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.supplier_id = s.id) AS product_count
                    FROM suppliers s ORDER BY s.name`);
  res.json({ success: true, data: rows });
});

router.get('/:id', requirePermission('suppliers.read'), asyncHandler(async (req, res) => {
  const supplier = get('SELECT * FROM suppliers WHERE id = ?', req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404, 'NOT_FOUND');
  res.json({ success: true, data: supplier });
}));

router.post('/', requirePermission('suppliers.write'), asyncHandler(async (req, res) => {
  if (!req.body?.name) throw new AppError('Supplier name is required', 400, 'VALIDATION');
  const now = new Date().toISOString();
  const values = FIELDS.map(f => req.body[f] ?? '');
  const result = run(
    `INSERT INTO suppliers (${FIELDS.join(', ')}, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...values, asBool(req.body.is_active, true) ? 1 : 0, now, now
  );
  const id = Number(result.lastInsertRowid);
  audit(req.user, 'CREATE', 'suppliers', id, req.body.name);
  res.status(201).json({ success: true, data: get('SELECT * FROM suppliers WHERE id = ?', id) });
}));

router.put('/:id', requirePermission('suppliers.write'), asyncHandler(async (req, res) => {
  const supplier = get('SELECT * FROM suppliers WHERE id = ?', req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404, 'NOT_FOUND');
  const values = FIELDS.map(f => req.body[f] !== undefined ? req.body[f] : supplier[f]);
  run(`UPDATE suppliers SET ${FIELDS.map(f => `${f} = ?`).join(', ')}, is_active = ?, updated_at = ? WHERE id = ?`,
    ...values, asBool(req.body.is_active ?? supplier.is_active, true) ? 1 : 0, new Date().toISOString(), supplier.id);
  audit(req.user, 'UPDATE', 'suppliers', supplier.id, req.body.name || supplier.name);
  res.json({ success: true, data: get('SELECT * FROM suppliers WHERE id = ?', supplier.id) });
}));

router.delete('/:id', requirePermission('suppliers.write'), asyncHandler(async (req, res) => {
  const supplier = get('SELECT * FROM suppliers WHERE id = ?', req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404, 'NOT_FOUND');
  run('UPDATE suppliers SET is_active = 0, updated_at = ? WHERE id = ?', new Date().toISOString(), supplier.id);
  audit(req.user, 'DEACTIVATE', 'suppliers', supplier.id, supplier.name);
  res.json({ success: true, message: `${supplier.name} was deactivated` });
}));

export default router;
