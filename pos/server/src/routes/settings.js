import { Router } from 'express';
import { get, all, audit } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination } from '../utils/http.js';
import { getSettings, setSetting } from '../utils/settings.js';
import { applyCatalogue, catalogueTypes } from '../db/catalogue.js';
import { DEFAULT_SETTINGS } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

router.get('/', requirePermission('settings.read'), (_req, res) => {
  res.json({ success: true, data: getSettings() });
});

router.put('/', requirePermission('settings.write'), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const unknown = Object.keys(body).filter(key => !(key in DEFAULT_SETTINGS));
  if (unknown.length) throw new AppError(`Unknown settings: ${unknown.join(', ')}`, 400, 'VALIDATION');

  const updated = { ...getSettings() };
  for (const [key, value] of Object.entries(body)) {
    const expectedType = typeof DEFAULT_SETTINGS[key];
    if (expectedType === 'number') {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new AppError(`${key} must be a number`, 400, 'VALIDATION');
      updated[key] = parsed;
    } else if (expectedType === 'boolean') {
      updated[key] = value === true || value === 'true' || value === 1 || value === '1';
    } else {
      updated[key] = String(value ?? '');
    }
  }
  for (const [key, value] of Object.entries(body)) setSetting(key, updated[key]);
  audit(req.user, 'UPDATE', 'settings', 'general', `Changed: ${Object.keys(body).join(', ')}`);
  res.json({ success: true, data: updated, message: 'Settings saved' });
}));

router.get('/catalogue-types', requirePermission('settings.read'), (_req, res) => {
  res.json({ success: true, data: catalogueTypes() });
});

router.post('/catalogue', requirePermission('settings.write'), asyncHandler(async (req, res) => {
  const { businessType } = req.body || {};
  if (!businessType) throw new AppError('businessType is required', 400, 'VALIDATION');
  try {
    const result = applyCatalogue(String(businessType));
    audit(req.user, 'LOAD_CATALOGUE', 'settings', businessType, `${result.created} products preloaded`);
    res.json({ success: true, message: `${result.created} ${result.label} products loaded`, data: result });
  } catch (error) {
    throw new AppError(error.message, 400, 'CATALOGUE_FAILED');
  }
}));

router.get('/audit', requirePermission('users.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const total = get('SELECT COUNT(*) AS c FROM audit_log').c;
  const rows = all('SELECT * FROM audit_log ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?', limit, offset);
  res.json({ success: true, data: rows, pagination: { page, limit, total } });
}));

export default router;
