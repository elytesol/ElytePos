import { Router } from 'express';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, asBool } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get('/', requirePermission('products.read'), (req, res) => {
  const rows = all(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS product_count
                    FROM categories c ORDER BY c.sort_order, c.name`);
  res.json({ success: true, data: rows });
});

router.post('/', requirePermission('products.write'), asyncHandler(async (req, res) => {
  const { name, description = '', sort_order = 0, is_active = 1 } = req.body || {};
  if (!name) throw new AppError('Category name is required', 400, 'VALIDATION');
  if (get('SELECT id FROM categories WHERE name = ? COLLATE NOCASE', name)) throw new AppError('Category already exists', 409, 'DUPLICATE');
  const now = new Date().toISOString();
  const result = run('INSERT INTO categories (name, description, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    name, description, Number(sort_order) || 0, asBool(is_active, true) ? 1 : 0, now, now);
  const id = Number(result.lastInsertRowid);
  audit(req.user, 'CREATE', 'categories', id, name);
  res.status(201).json({ success: true, data: get('SELECT * FROM categories WHERE id = ?', id) });
}));

router.put('/:id', requirePermission('products.write'), asyncHandler(async (req, res) => {
  const category = get('SELECT * FROM categories WHERE id = ?', req.params.id);
  if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');
  const { name = category.name, description = category.description, sort_order = category.sort_order, is_active = category.is_active } = req.body || {};
  const clash = get('SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id <> ?', name, category.id);
  if (clash) throw new AppError('Category already exists', 409, 'DUPLICATE');
  run('UPDATE categories SET name = ?, description = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?',
    name, description, Number(sort_order) || 0, asBool(is_active, true) ? 1 : 0, new Date().toISOString(), category.id);
  audit(req.user, 'UPDATE', 'categories', category.id, name);
  res.json({ success: true, data: get('SELECT * FROM categories WHERE id = ?', category.id) });
}));

router.delete('/:id', requirePermission('products.write'), asyncHandler(async (req, res) => {
  const category = get('SELECT * FROM categories WHERE id = ?', req.params.id);
  if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');
  const count = get('SELECT COUNT(*) AS c FROM products WHERE category_id = ?', category.id).c;
  if (count > 0) {
    run('UPDATE categories SET is_active = 0, updated_at = ? WHERE id = ?', new Date().toISOString(), category.id);
    audit(req.user, 'DEACTIVATE', 'categories', category.id, category.name);
    return res.json({ success: true, message: 'Category deactivated because it still has products' });
  }
  run('DELETE FROM categories WHERE id = ?', category.id);
  audit(req.user, 'DELETE', 'categories', category.id, category.name);
  res.json({ success: true, message: 'Category deleted' });
}));

export default router;
