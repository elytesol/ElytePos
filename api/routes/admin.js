import express from 'express';
import {
  getDb, clientToApi, licenseToApi, orderToApi, insertEvent,
} from '../db.js';
import { runReminderJob, sendSuspension } from '../reminders.js';
import {
  authMiddleware, adminMiddleware, asyncHandler, sendError, sendSuccess,
} from '../utils.js';

const router = express.Router();
const guarded = [authMiddleware, adminMiddleware];

router.get('/admin/overview', ...guarded, (req, res) => {
  const db = getDb();
  const one = (sql, ...params) => Number(db.prepare(sql).get(...params).c || 0);
  const stats = {
    clients: one("SELECT COUNT(*) AS c FROM clients WHERE role = 'client'"),
    orders: one('SELECT COUNT(*) AS c FROM orders'),
    paid_orders: one("SELECT COUNT(*) AS c FROM orders WHERE status = 'paid'"),
    revenue: Number(db.prepare("SELECT COALESCE(SUM(amount), 0) AS c FROM orders WHERE status = 'paid'").get().c || 0),
    active_licenses: one("SELECT COUNT(*) AS c FROM licenses WHERE status = 'active'"),
    suspended_licenses: one("SELECT COUNT(*) AS c FROM licenses WHERE status = 'suspended'"),
  };
  return sendSuccess(res, stats, { stats });
});

router.get('/admin/orders', ...guarded, (req, res) => {
  const rows = getDb().prepare('SELECT * FROM orders ORDER BY id DESC').all();
  return sendSuccess(res, rows.map(orderToApi));
});

router.get('/admin/clients', ...guarded, (req, res) => {
  const rows = getDb().prepare("SELECT * FROM clients ORDER BY id DESC").all();
  return sendSuccess(res, rows.map(clientToApi));
});

router.get('/admin/licenses', ...guarded, (req, res) => {
  const rows = getDb().prepare(`
    SELECT l.*, p.name AS plan_name FROM licenses l
    LEFT JOIN plans p ON p.id = l.plan_id ORDER BY l.id DESC
  `).all();
  return sendSuccess(res, rows.map(licenseToApi));
});

async function changeStatus(req, res, status, type, message) {
  const id = req.params.id;
  const license = getDb().prepare('SELECT * FROM licenses WHERE id = ?').get(id);
  if (!license) return sendError(res, 404, 'LICENSE_NOT_FOUND', 'Licence not found');
  getDb().prepare('UPDATE licenses SET status = ? WHERE id = ?').run(status, id);
  insertEvent(license.id, type, message);
  const updated = getDb().prepare(`
    SELECT l.*, p.name AS plan_name FROM licenses l
    LEFT JOIN plans p ON p.id = l.plan_id WHERE l.id = ?
  `).get(id);
  if (status === 'suspended') {
    try { await sendSuspension(updated); } catch (err) { console.error('[admin] suspension notice failed:', err.message); }
  }
  return sendSuccess(res, licenseToApi(updated), { message });
}

router.post('/admin/licenses/:id/suspend', ...guarded, asyncHandler((req, res) =>
  changeStatus(req, res, 'suspended', 'suspended', 'Licence suspended by admin')));

router.post('/admin/licenses/:id/reinstate', ...guarded, asyncHandler((req, res) => {
  const license = getDb().prepare('SELECT * FROM licenses WHERE id = ?').get(req.params.id);
  if (!license) return sendError(res, 404, 'LICENSE_NOT_FOUND', 'Licence not found');
  const expired = new Date(license.expires_at).getTime() <= Date.now();
  const status = expired ? 'expired' : 'active';
  return changeStatus(req, res, status, 'reinstated', 'Licence reinstated by admin');
}));

router.post('/admin/reminders/run', ...guarded, asyncHandler(async (req, res) => {
  const result = await runReminderJob();
  return res.json({ success: true, ...result, data: result });
}));

export default router;
