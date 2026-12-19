import { Router } from 'express';
import { all, get, run, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/http.js';
import { PERMISSIONS } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

function parsePermissions(value) {
  if (!Array.isArray(value)) throw new AppError('Permissions must be an array', 400, 'VALIDATION');
  const invalid = value.filter(p => !PERMISSIONS.includes(p) && p !== '*');
  if (invalid.length) throw new AppError(`Unknown permissions: ${invalid.join(', ')}`, 400, 'VALIDATION');
  return [...new Set(value)];
}

router.get('/', requirePermission('roles.read'), (_req, res) => {
  const rows = all(`SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id AND u.is_active = 1) AS user_count FROM roles r ORDER BY r.id`);
  res.json({
    success: true,
    data: rows.map(row => ({ ...row, permissions: (() => { try { return JSON.parse(row.permissions); } catch { return []; } })() })),
    availablePermissions: PERMISSIONS
  });
});

router.post('/', requirePermission('roles.write'), asyncHandler(async (req, res) => {
  const { name, description = '', permissions = [] } = req.body || {};
  if (!name) throw new AppError('Role name is required', 400, 'VALIDATION');
  if (get('SELECT id FROM roles WHERE name = ? COLLATE NOCASE', name)) throw new AppError('Role already exists', 409, 'DUPLICATE');
  const perms = parsePermissions(permissions);
  const now = new Date().toISOString();
  const result = run('INSERT INTO roles (name, description, permissions, is_system, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)',
    name, description, JSON.stringify(perms), now, now);
  const id = Number(result.lastInsertRowid);
  audit(req.user, 'CREATE', 'roles', id, name);
  res.status(201).json({ success: true, data: get('SELECT * FROM roles WHERE id = ?', id) });
}));

router.put('/:id', requirePermission('roles.write'), asyncHandler(async (req, res) => {
  const role = get('SELECT * FROM roles WHERE id = ?', req.params.id);
  if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
  const { name = role.name, description = role.description, permissions } = req.body || {};
  const clash = get('SELECT id FROM roles WHERE name = ? COLLATE NOCASE AND id <> ?', name, role.id);
  if (clash) throw new AppError('Role already exists', 409, 'DUPLICATE');
  const currentPerms = (() => { try { return JSON.parse(role.permissions); } catch { return []; } })();
  const perms = permissions !== undefined ? parsePermissions(permissions) : currentPerms;

  if (Number(role.id) === Number(req.user.role_id) && !perms.includes('*') && perms.length === 0) {
    throw new AppError('Your own role must keep at least one permission', 400, 'SELF_ROLE');
  }
  run('UPDATE roles SET name = ?, description = ?, permissions = ?, updated_at = ? WHERE id = ?',
    name, description, JSON.stringify(perms), new Date().toISOString(), role.id);
  audit(req.user, 'UPDATE', 'roles', role.id, name);
  res.json({ success: true, data: { ...get('SELECT * FROM roles WHERE id = ?', role.id), permissions: perms } });
}));

router.delete('/:id', requirePermission('roles.write'), asyncHandler(async (req, res) => {
  const role = get('SELECT * FROM roles WHERE id = ?', req.params.id);
  if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
  if (role.is_system) throw new AppError('System roles cannot be deleted', 409, 'SYSTEM_ROLE');
  if (Number(role.id) === Number(req.user.role_id)) throw new AppError('You cannot delete your own role', 400, 'SELF_ROLE');
  const users = get('SELECT COUNT(*) AS c FROM users WHERE role_id = ?', role.id).c;
  if (users > 0) throw new AppError(`This role is assigned to ${users} user(s)`, 409, 'ROLE_IN_USE');
  run('DELETE FROM roles WHERE id = ?', role.id);
  audit(req.user, 'DELETE', 'roles', role.id, role.name);
  res.json({ success: true, message: `${role.name} was deleted` });
}));

export default router;
