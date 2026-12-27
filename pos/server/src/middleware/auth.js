import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { get, ROOT } from '../db/database.js';
import { AppError } from '../utils/http.js';

function loadSecret() {
  if (process.env.ELYTEPOS_JWT_SECRET) return process.env.ELYTEPOS_JWT_SECRET;
  const dir = process.env.ELYTEPOS_DATA_DIR || path.join(ROOT, 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, '.jwt-secret');
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  }
  return fs.readFileSync(file, 'utf8').trim();
}

const SECRET = loadSecret();
const TOKEN_TTL = process.env.ELYTEPOS_TOKEN_TTL || '12h';

export function findUserByUsername(username) {
  return get(
    `SELECT u.*, r.name AS role_name, r.permissions AS role_permissions, b.name AS branch_name, b.is_main AS branch_is_main
     FROM users u JOIN roles r ON r.id = u.role_id
     LEFT JOIN branches b ON b.id = u.branch_id
     WHERE u.username = ? COLLATE NOCASE`,
    username
  );
}

export function findUserById(id) {
  return get(
    `SELECT u.*, r.name AS role_name, r.permissions AS role_permissions, b.name AS branch_name, b.is_main AS branch_is_main
     FROM users u JOIN roles r ON r.id = u.role_id
     LEFT JOIN branches b ON b.id = u.branch_id
     WHERE u.id = ?`,
    id
  );
}

export function publicUser(user) {
  if (!user) return null;
  let permissions = [];
  try { permissions = JSON.parse(user.role_permissions || '[]'); } catch { permissions = []; }
  return {
    id: user.id,
    username: user.username,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    roleId: user.role_id,
    role: user.role_name,
    permissions,
    branchId: user.branch_id ?? null,
    branchName: user.branch_name || null,
    isMainBranch: !!user.branch_is_main,
    isSuperuser: user.role_name === 'superuser',
    canManageAllBranches: ['superuser', 'administrator'].includes(user.role_name),
    isActive: !!user.is_active,
    lastLoginAt: user.last_login_at
  };
}

export function isSuperuser(req) {
  return req.auth?.role === 'superuser';
}

export function canManageAllBranches(req) {
  return ['superuser', 'administrator'].includes(req.auth?.role);
}

/** Resolve which branch a request may act on. */
export function resolveBranch(req, requestedId) {
  if (requestedId !== undefined && requestedId !== null && requestedId !== '') {
    const id = Number(requestedId);
    if (!canManageAllBranches(req) && id !== Number(req.auth.branchId)) {
      throw Object.assign(new Error('You can only access your own branch'), { status: 403 });
    }
    return id;
  }
  return req.auth.branchId;
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, SECRET, { expiresIn: TOKEN_TTL });
}

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));

  try {
    const payload = jwt.verify(token, SECRET);
    const user = findUserById(payload.sub);
    if (!user || !user.is_active) return next(new AppError('Your account is inactive or no longer exists', 401, 'UNAUTHENTICATED'));
    req.user = user;
    req.auth = publicUser(user);
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') return next(new AppError('Session expired. Please log in again', 401, 'TOKEN_EXPIRED'));
    next(new AppError('Invalid authentication token', 401, 'UNAUTHENTICATED'));
  }
}

export function requirePermission(...permissions) {
  return (req, _res, next) => {
    if (!req.auth) return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    const held = new Set(req.auth.permissions || []);
    if (held.has('*')) return next();
    if (permissions.every(p => held.has(p))) return next();
    next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
  };
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.auth) return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    if (roles.includes(req.auth.role)) return next();
    next(new AppError('This action is restricted to specific roles', 403, 'FORBIDDEN'));
  };
}
