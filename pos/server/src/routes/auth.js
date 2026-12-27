import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { get, run, audit } from '../db/database.js';
import { requireAuth, findUserByUsername, publicUser, signToken } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/http.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' }
});

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) throw new AppError('Username and password are required', 400, 'VALIDATION');

  const user = findUserByUsername(String(username).trim());
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    audit(null, 'LOGIN_FAILED', 'auth', '', `Failed login for ${username}`);
    throw new AppError('Invalid username or password', 401, 'INVALID_CREDENTIALS');
  }
  if (!user.is_active) throw new AppError('This account has been deactivated', 403, 'ACCOUNT_INACTIVE');

  run('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?', new Date().toISOString(), new Date().toISOString(), user.id);
  audit(user, 'LOGIN', 'auth', user.id, 'User signed in');

  res.json({
    success: true,
    token: signToken(user),
    user: publicUser(findUserByUsername(user.username))
  });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.auth });
});

router.post('/change-password', requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) throw new AppError('Both current and new passwords are required', 400, 'VALIDATION');
  if (String(newPassword).length < 6) throw new AppError('New password must be at least 6 characters', 400, 'VALIDATION');

  const user = get('SELECT * FROM users WHERE id = ?', req.user.id);
  if (!bcrypt.compareSync(String(currentPassword), user.password_hash)) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }
  run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    bcrypt.hashSync(String(newPassword), 10), new Date().toISOString(), user.id);
  audit(req.user, 'CHANGE_PASSWORD', 'users', user.id, 'Password changed');
  res.json({ success: true, message: 'Password changed successfully' });
}));

export default router;
