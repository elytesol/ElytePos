import express from 'express';
import { rateLimit } from 'express-rate-limit';

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.', code: 'RATE_LIMITED' } });
import {
  getDb, clientToApi, findClientByEmail,
} from '../db.js';
import {
  hashPassword, comparePassword, generateToken, authMiddleware,
  asyncHandler, sendError, sendSuccess,
} from '../utils.js';

const router = express.Router();

function validEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/auth/register', authLimiter, asyncHandler(async (req, res) => {
  const { name, email, phone, password, company } = req.body || {};
  if (!name || !email || !phone || !password) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'name, email, phone and password are required');
  }
  if (!validEmail(email)) return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid email address');
  if (String(password).length < 6) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Password must be at least 6 characters');
  }
  if (findClientByEmail(email)) {
    return sendError(res, 409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const id = Number(getDb().prepare(`
    INSERT INTO clients (name, email, phone, company, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, ?, 'client', ?)
  `).run(name, email, phone, company || null, await hashPassword(password), new Date().toISOString()).lastInsertRowid);
  const client = clientToApi(getDb().prepare('SELECT * FROM clients WHERE id = ?').get(id));
  const token = generateToken(client);
  return res.status(201).json({ success: true, token, client, data: { token, client }, message: 'Account created' });
}));

router.post('/auth/login', authLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return sendError(res, 400, 'VALIDATION_ERROR', 'email and password are required');
  const row = findClientByEmail(email);
  if (!row || !(await comparePassword(password, row.password_hash))) {
    return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  const client = clientToApi(row);
  const token = generateToken(client);
  return res.json({ success: true, token, client, data: { token, client }, message: 'Login successful' });
}));

router.get('/auth/me', authMiddleware, (req, res) => {
  const row = getDb().prepare('SELECT * FROM clients WHERE id = ?').get(req.auth.id);
  if (!row) return sendError(res, 401, 'INVALID_TOKEN', 'Account no longer exists');
  const client = clientToApi(row);
  return res.json({ success: true, client, data: { client } });
});

export default router;
