import { Router } from 'express';
import { all, get } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { asyncHandler, parsePagination, parseBoundary } from '../utils/http.js';

const router = Router();
router.use(requireAuth, requirePermission('audit.read'));

router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 100);
  const clauses = [];
  const params = [];
  if (req.query.user_id) { clauses.push('user_id = ?'); params.push(req.query.user_id); }
  if (req.query.action) { clauses.push('action = ?'); params.push(req.query.action); }
  if (req.query.entity) { clauses.push('entity = ?'); params.push(req.query.entity); }
  const from = parseBoundary(req.query.from, false, req.query.from_time);
  const to = parseBoundary(req.query.to, true, req.query.to_time);
  if (from) { clauses.push('created_at >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('created_at <= ?'); params.push(to.toISOString()); }
  if (req.query.search) {
    clauses.push('(username LIKE ? OR action LIKE ? OR entity LIKE ? OR entity_id LIKE ? OR details LIKE ?)');
    const term = `%${req.query.search}%`;
    params.push(term, term, term, term, term);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS c FROM audit_log ${where}`, ...params).c;
  const rows = all(`SELECT * FROM audit_log ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, ...params, limit, offset);
  const actions = all('SELECT DISTINCT action FROM audit_log ORDER BY action').map(row => row.action);
  const entities = all('SELECT DISTINCT entity FROM audit_log ORDER BY entity').map(row => row.entity);
  res.json({ success: true, data: rows, actions, entities, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

export default router;
