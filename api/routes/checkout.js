import express from 'express';
import { rateLimit } from 'express-rate-limit';

const checkoutLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many checkout attempts. Please try again later.', code: 'RATE_LIMITED' } });
import {
  getDb, findPlanById, findClientById, findOrderById, orderToApi, getHostedAccount,
} from '../db.js';
import {
  VALID_DURATIONS, VALID_PLATFORMS, calculateAmount, verifyToken,
  asyncHandler, sendError, nowIso, ApiError,
} from '../utils.js';
import { isDemoMode, stkPush, handleCallback, demoConfirm } from '../mpesa.js';

const router = express.Router();

/** Attach the client when a valid Bearer token is present (optional auth). */
function optionalAuth(req, res, next) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  if (match) {
    const payload = verifyToken(match[1].trim());
    if (payload) req.auth = { id: payload.id, role: payload.role, email: payload.email };
  }
  next();
}

router.post('/checkout/stk', checkoutLimiter, optionalAuth, asyncHandler(async (req, res) => {
  const {
    plan_id, business_type, platform, duration_months, phone, name, email, company,
  } = req.body || {};
  const months = Number(duration_months);

  if (!plan_id || !business_type || !platform || !months || !phone) {
    return sendError(res, 400, 'VALIDATION_ERROR',
      'plan_id, business_type, platform, duration_months and phone are required');
  }
  const plan = findPlanById(plan_id);
  if (!plan) return sendError(res, 404, 'PLAN_NOT_FOUND', 'Plan not found');
  if (!VALID_PLATFORMS.includes(platform)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'platform must be windows, linux or online');
  }
  if (!VALID_DURATIONS.includes(months)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'duration_months must be 1, 3, 6 or 12');
  }

  // Resolve the client: authenticated user first, then a matching email.
  let client = req.auth ? findClientById(req.auth.id) : null;
  if (!client && email) {
    client = getDb().prepare('SELECT * FROM clients WHERE email = ?').get(email) || null;
  }
  if (!client && name && email) {
    const id = Number(getDb().prepare(`
      INSERT INTO clients (name, email, phone, company, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, ?, 'client', ?)
    `).run(name, email, phone, company || null, '', new Date().toISOString()).lastInsertRowid);
    client = findClientById(id);
  }

  const amount = calculateAmount(plan.monthly_price, months);
  const orderId = Number(getDb().prepare(`
    INSERT INTO orders
      (client_id, plan_id, business_type, platform, duration_months, amount, status, phone, checkout_request_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, NULL, ?)
  `).run(
    client ? client.id : null, plan.id, business_type, platform, months, amount,
    String(phone), nowIso()
  ).lastInsertRowid);

  if (isDemoMode()) {
    const checkoutRequestId = `demo-${orderId}-${Date.now()}`;
    getDb().prepare('UPDATE orders SET checkout_request_id = ? WHERE id = ?')
      .run(checkoutRequestId, orderId);
    const order = findOrderById(orderId);
    return res.json({
      success: true,
      demo: true,
      order_id: orderId,
      checkout_request_id: checkoutRequestId,
      amount,
      message: 'Demo checkout initiated. Call /api/mpesa/demo-confirm to simulate payment.',
      data: { ...orderToApi(order), demo: true },
    });
  }

  try {
    const result = await stkPush({ phone, amount, orderId, client });
    getDb().prepare('UPDATE orders SET checkout_request_id = ? WHERE id = ?')
      .run(result.checkoutRequestId || null, orderId);
    const order = findOrderById(orderId);
    return res.json({
      success: true,
      order_id: orderId,
      checkout_request_id: result.checkoutRequestId,
      amount,
      message: 'STK push sent. Approve the prompt on your phone.',
      data: { ...orderToApi(order), amount },
    });
  } catch (err) {
    getDb().prepare("UPDATE orders SET status = 'failed' WHERE id = ?").run(orderId);
    return sendError(res, err.status || 502, err.code || 'CHECKOUT_FAILED', err.message, { order_id: orderId });
  }
}));

function deliveryInfo(order, license) {
  if (!license || order.status !== 'paid') return {};
  if (order.platform === 'online') {
    return { hosted: getHostedAccount(license.id) };
  }
  return {
    download: {
      windows: '/downloads/ElytePOS-Setup-1.0.0.exe',
      linux: '/downloads/ElytePOS-x86_64.AppImage'
    }
  };
}

router.get('/checkout/status/:orderId', (req, res) => {
  const order = findOrderById(req.params.orderId);
  if (!order) return sendError(res, 404, 'ORDER_NOT_FOUND', 'Order not found');
  const license = getDb().prepare('SELECT * FROM licenses WHERE order_id = ?').get(order.id);
  const messages = {
    pending: 'Awaiting payment confirmation',
    paid: 'Payment confirmed',
    failed: 'Payment failed',
  };
  const payload = {
    status: order.status,
    license_key: license ? license.license_key : null,
    message: messages[order.status] || 'Order processed',
    order: orderToApi(order),
    ...deliveryInfo(order, license),
  };
  return res.json({ success: true, ...payload, data: payload });
});

router.post('/mpesa/callback', asyncHandler(async (req, res) => {
  try {
    const result = await handleCallback(req.body);
    // Always ACK Daraja so it stops retrying.
    return res.json({
      success: true,
      ResultCode: 0,
      ResultDesc: 'Accepted',
      message: result.message || 'Callback received',
      data: result,
    });
  } catch (err) {
    console.error('[mpesa] callback error:', err.message);
    return res.json({ success: false, ResultCode: 0, ResultDesc: 'Accepted', message: 'Callback received with errors' });
  }
}));

router.post('/mpesa/demo-confirm', asyncHandler(async (req, res) => {
  const { order_id, mpesa_receipt } = req.body || {};
  if (!order_id) return sendError(res, 400, 'VALIDATION_ERROR', 'order_id is required');
  try {
    const { order, license } = await demoConfirm(order_id, mpesa_receipt);
    const payload = {
      order_id: order.id,
      license_key: license ? license.license_key : null,
      status: 'paid',
      message: 'Payment confirmed and licence issued',
      order: orderToApi(order),
      license,
      ...deliveryInfo(order, license),
    };
    return res.json({ success: true, ...payload, data: payload });
  } catch (err) {
    if (err instanceof ApiError) return sendError(res, err.status, err.code, err.message);
    throw err;
  }
}));

export default router;
