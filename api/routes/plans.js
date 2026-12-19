import express from 'express';
import { getDb, planToApi } from '../db.js';
import { sendSuccess } from '../utils.js';

const router = express.Router();

router.get('/business-types', (req, res) => {
  const rows = getDb().prepare(
    'SELECT slug, name, description, icon FROM business_types ORDER BY id'
  ).all();
  return sendSuccess(res, rows);
});

router.get('/plans', (req, res) => {
  const { platform } = req.query;
  let rows = getDb().prepare('SELECT * FROM plans ORDER BY monthly_price').all();
  if (platform) {
    rows = rows.filter((p) => {
      try { return JSON.parse(p.supported_platforms).includes(platform); } catch { return false; }
    });
  }
  return sendSuccess(res, rows.map(planToApi));
});

export default router;
