import { Router } from 'express';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get('/', requirePermission('customers.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const params = [];
  let where = '';
  if (req.query.search) {
    where = 'WHERE name LIKE ? OR phone LIKE ?';
    const term = `%${req.query.search}%`;
    params.push(term, term);
  }
  const total = get(`SELECT COUNT(*) AS c FROM customers ${where}`, ...params).c;
  const rows = all(
    `SELECT c.*, (SELECT COUNT(*) FROM sales s WHERE s.customer_id = c.id AND s.status = 'COMPLETED') AS visits,
            (SELECT COALESCE(SUM(s.total), 0) FROM sales s WHERE s.customer_id = c.id AND s.status = 'COMPLETED') AS lifetime_value
     FROM customers c ${where} ORDER BY c.name LIMIT ? OFFSET ?`,
    ...params, limit, offset
  );
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

router.get('/:id', requirePermission('customers.read'), asyncHandler(async (req, res) => {
  const customer = get('SELECT * FROM customers WHERE id = ?', req.params.id);
  if (!customer) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  res.json({ success: true, data: customer });
}));

router.post('/', requirePermission('customers.write'), asyncHandler(async (req, res) => {
  const { name, phone = '', email = '', notes = '' } = req.body || {};
  if (!name) throw new AppError('Customer name is required', 400, 'VALIDATION');
  if (phone) {
    const clash = get('SELECT id FROM customers WHERE phone = ?', phone);
    if (clash) throw new AppError('A customer with this phone number already exists', 409, 'DUPLICATE');
  }
  const now = new Date().toISOString();
  const result = run('INSERT INTO customers (name, phone, email, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    name, phone, email, notes, now, now);
  const id = Number(result.lastInsertRowid);
  audit(req.user, 'CREATE', 'customers', id, name);
  res.status(201).json({ success: true, data: get('SELECT * FROM customers WHERE id = ?', id) });
}));

router.put('/:id', requirePermission('customers.write'), asyncHandler(async (req, res) => {
  const customer = get('SELECT * FROM customers WHERE id = ?', req.params.id);
  if (!customer) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  const { name = customer.name, phone = customer.phone, email = customer.email, notes = customer.notes } = req.body || {};
  if (phone && phone !== customer.phone) {
    const clash = get('SELECT id FROM customers WHERE phone = ? AND id <> ?', phone, customer.id);
    if (clash) throw new AppError('A customer with this phone number already exists', 409, 'DUPLICATE');
  }
  run('UPDATE customers SET name = ?, phone = ?, email = ?, notes = ?, updated_at = ? WHERE id = ?',
    name, phone, email, notes, new Date().toISOString(), customer.id);
  audit(req.user, 'UPDATE', 'customers', customer.id, name);
  res.json({ success: true, data: get('SELECT * FROM customers WHERE id = ?', customer.id) });
}));

router.delete('/:id', requirePermission('customers.write'), asyncHandler(async (req, res) => {
  const customer = get('SELECT * FROM customers WHERE id = ?', req.params.id);
  if (!customer) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  const sales = get('SELECT COUNT(*) AS c FROM sales WHERE customer_id = ?', customer.id).c;
  if (sales > 0) throw new AppError('This customer has sales history and cannot be deleted', 409, 'HAS_HISTORY');
  run('DELETE FROM customers WHERE id = ?', customer.id);
  audit(req.user, 'DELETE', 'customers', customer.id, customer.name);
  res.json({ success: true, message: 'Customer deleted' });
}));

export default router;
