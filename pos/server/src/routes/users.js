import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission, isSuperuser, publicUser } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const USER_SELECT = `SELECT u.id, u.username, u.full_name, u.email, u.phone, u.role_id, u.branch_id,
  u.is_active, u.last_login_at, u.created_at, r.name AS role_name, r.description AS role_description,
  b.name AS branch_name
  FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN branches b ON b.id = u.branch_id`;

router.get('/', requirePermission('users.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const total = get('SELECT COUNT(*) AS c FROM users').c;
  const rows = all(`${USER_SELECT} ORDER BY u.id LIMIT ? OFFSET ?`, limit, offset);
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

router.post('/', requirePermission('users.write'), asyncHandler(async (req, res) => {
  const { username, full_name, email = '', phone = '', password, role_id, branch_id, is_active = 1 } = req.body || {};
  if (!username || !full_name || !password || !role_id) {
    throw new AppError('Username, full name, password and role are required', 400, 'VALIDATION');
  }
  if (String(password).length < 6) throw new AppError('Password must be at least 6 characters', 400, 'VALIDATION');
  if (get('SELECT id FROM users WHERE username = ? COLLATE NOCASE', username)) throw new AppError('Username already exists', 409, 'DUPLICATE');
  const role = get('SELECT id, name FROM roles WHERE id = ?', role_id);
  if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
  if (role.name === 'superuser' && !isSuperuser(req)) throw new AppError('Only a super-user can create super-user accounts', 403, 'FORBIDDEN');
  const assignedBranch = branch_id || req.auth.branchId;
  if (!get('SELECT id FROM branches WHERE id = ?', assignedBranch)) throw new AppError('Branch not found', 404, 'NOT_FOUND');

  const now = new Date().toISOString();
  const result = run(
    `INSERT INTO users (username, full_name, email, phone, password_hash, role_id, branch_id, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    String(username).trim(), full_name, email, phone, bcrypt.hashSync(String(password), 10),
    role_id, assignedBranch, is_active ? 1 : 0, now, now
  );
  const id = Number(result.lastInsertRowid);
  audit(req.user, 'CREATE', 'users', id, username);
  res.status(201).json({ success: true, data: get(`${USER_SELECT} WHERE u.id = ?`, id) });
}));

router.put('/:id', requirePermission('users.write'), asyncHandler(async (req, res) => {
  const user = get('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  const currentRole = get('SELECT name FROM roles WHERE id = ?', user.role_id);
  if (currentRole?.name === 'superuser' && !isSuperuser(req)) {
    throw new AppError('Only a super-user can modify a super-user account', 403, 'FORBIDDEN');
  }

  const { full_name = user.full_name, email = user.email, phone = user.phone,
          role_id = user.role_id, branch_id = user.branch_id, is_active = user.is_active, password } = req.body || {};
  const role = get('SELECT id, name FROM roles WHERE id = ?', role_id);
  if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
  if (role.name === 'superuser' && !isSuperuser(req)) throw new AppError('Only a super-user can assign the super-user role', 403, 'FORBIDDEN');
  if (!get('SELECT id FROM branches WHERE id = ?', branch_id)) throw new AppError('Branch not found', 404, 'NOT_FOUND');

  if (Number(user.id) === Number(req.user.id) && !is_active) throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATE');
  if (Number(user.id) === Number(req.user.id) && Number(role_id) !== Number(user.role_id) && !isSuperuser(req)) {
    throw new AppError('You cannot change your own role', 400, 'SELF_ROLE_CHANGE');
  }

  const hash = password ? bcrypt.hashSync(String(password), 10) : user.password_hash;
  if (password && String(password).length < 6) throw new AppError('Password must be at least 6 characters', 400, 'VALIDATION');
  run(`UPDATE users SET full_name = ?, email = ?, phone = ?, role_id = ?, branch_id = ?, is_active = ?, password_hash = ?, updated_at = ? WHERE id = ?`,
    full_name, email, phone, role_id, branch_id, is_active ? 1 : 0, hash, new Date().toISOString(), user.id);
  audit(req.user, 'UPDATE', 'users', user.id, full_name);
  res.json({ success: true, data: get(`${USER_SELECT} WHERE u.id = ?`, user.id) });
}));

router.delete('/:id', requirePermission('users.write'), asyncHandler(async (req, res) => {
  const user = get('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  if (Number(user.id) === Number(req.user.id)) throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATE');
  const role = get('SELECT name FROM roles WHERE id = ?', user.role_id);
  if (role?.name === 'superuser' && !isSuperuser(req)) throw new AppError('Only a super-user can deactivate a super-user account', 403, 'FORBIDDEN');
  run('UPDATE users SET is_active = 0, updated_at = ? WHERE id = ?', new Date().toISOString(), user.id);
  audit(req.user, 'DEACTIVATE', 'users', user.id, user.username);
  res.json({ success: true, message: `${user.username} was deactivated` });
}));

router.get('/me/public', (req, res) => res.json({ success: true, data: publicUser(req.user) }));

export default router;
