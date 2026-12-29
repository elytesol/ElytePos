import { Router } from 'express';
import dayjs from 'dayjs';
import { all, get, run, transaction, nextInvoiceNumber, syncProductStock, audit } from '../db/database.js';
import { requireAuth, requirePermission, resolveBranch, canManageAllBranches } from '../middleware/auth.js';
import { AppError, asyncHandler, parsePagination, parseBoundary, money, asBool } from '../utils/http.js';
import { getSetting, getSettings } from '../utils/settings.js';
import {
  getMpesaConfig, normalizeMpesaPhone, stkPush,
  parseStkCallback, buildDemoCallback
} from '../utils/daraja.js';
import { TENDER_METHODS, RECEIPT_POWERED_BY, RECEIPT_POWERED_BY_CONTACT } from '../config/constants.js';
import { getEdition } from '../config/edition.js';
import { activeShift } from './shifts.js';

const router = Router();
router.use(requireAuth);

const SALE_SELECT = `
  SELECT s.*, s.is_credit, s.amount_paid, s.credit_balance, s.payment_status, s.credit_note,
         u.username AS cashier, u.full_name AS cashier_name, c.name AS customer_name, c.phone AS customer_phone,
         b.name AS branch_name,
         (SELECT GROUP_CONCAT(method, ', ') FROM sale_payments sp WHERE sp.sale_id = s.id) AS payment_methods,
         (SELECT COALESCE(SUM(amount), 0) FROM sale_payments sp WHERE sp.sale_id = s.id) AS amount_tendered
  FROM sales s
  JOIN users u ON u.id = s.user_id
  LEFT JOIN customers c ON c.id = s.customer_id
  LEFT JOIN branches b ON b.id = s.branch_id
`;

function branchStock(productId, branchId) {
  return get('SELECT quantity FROM branch_stock WHERE product_id = ? AND branch_id = ?', productId, branchId)?.quantity ?? 0;
}

function setBranchStock(productId, branchId, quantity) {
  run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
    branchId, productId, quantity, new Date().toISOString());
  syncProductStock(productId);
}

function loadSale(id) {
  const sale = get(`${SALE_SELECT} WHERE s.id = ?`, id);
  if (!sale) return null;
  return {
    ...sale,
    items: all('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id', id),
    payments: all('SELECT * FROM sale_payments WHERE sale_id = ? ORDER BY id', id),
    credit_payments: all('SELECT * FROM credit_payments WHERE sale_id = ? ORDER BY id', id),
    change: money((sale.amount_tendered || 0) - sale.total)
  };
}

router.get('/', requirePermission('sales.read'), asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, 50);
  const clauses = [];
  const params = [];
  const from = parseBoundary(req.query.from, false, req.query.from_time);
  const to = parseBoundary(req.query.to, true, req.query.to_time);
  if (from) { clauses.push('s.sale_date >= ?'); params.push(from.toISOString()); }
  if (to) { clauses.push('s.sale_date <= ?'); params.push(to.toISOString()); }
  if (req.query.status) { clauses.push('s.status = ?'); params.push(req.query.status); }
  if (req.query.customer_id) { clauses.push('s.customer_id = ?'); params.push(req.query.customer_id); }
  if (req.query.user_id) { clauses.push('s.user_id = ?'); params.push(req.query.user_id); }
  if (req.query.credit === 'true' || req.query.credit === '1') { clauses.push('s.is_credit = 1'); }
  if (req.query.payment_status) { clauses.push('s.payment_status = ?'); params.push(req.query.payment_status); }
  const branchId = req.query.branch_id || (canManageAllBranches(req) ? null : req.auth.branchId);
  if (branchId && branchId !== 'all') { clauses.push('s.branch_id = ?'); params.push(branchId); }
  if (req.query.search) {
    clauses.push('(s.invoice_no LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
    const term = `%${req.query.search}%`;
    params.push(term, term, term);
  }
  if (req.query.today === 'true' || req.query.today === '1') {
    clauses.push('s.sale_date >= ?');
    params.push(dayjs().startOf('day').toISOString());
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const completedWhere = where ? `${where} AND s.status = 'COMPLETED'` : "WHERE s.status = 'COMPLETED'";
  const total = get(`SELECT COUNT(*) AS c FROM sales s LEFT JOIN customers c ON c.id = s.customer_id ${where}`, ...params).c;
  const sums = get(`SELECT COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(profit),0) AS profit FROM sales s LEFT JOIN customers c ON c.id = s.customer_id ${completedWhere}`, ...params);
  const rows = all(`${SALE_SELECT} ${where} ORDER BY s.created_at DESC, s.id DESC LIMIT ? OFFSET ?`, ...params, limit, offset);
  res.json({
    success: true,
    data: rows.map(row => ({ ...row, change: money((row.amount_tendered || 0) - row.total) })),
    summary: { revenue: money(sums.revenue), profit: money(sums.profit) },
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}));

router.get('/:id', requirePermission('sales.read'), asyncHandler(async (req, res) => {
  const sale = loadSale(req.params.id);
  if (!sale) throw new AppError('Sale not found', 404, 'NOT_FOUND');
  res.json({ success: true, data: sale });
}));

router.post('/', requirePermission('pos.create'), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const items = body.items;
  if (!Array.isArray(items) || items.length === 0) throw new AppError('Add at least one item to the sale', 400, 'VALIDATION');

  const isCredit = body.is_credit === true || body.is_credit === 'true' || body.credit === true;
  const stkPushRequested = asBool(body.stk_push);
  let stkPhone = '';
  if (stkPushRequested) {
    if (isCredit) throw new AppError('STK push cannot be combined with a credit sale', 400, 'VALIDATION');
    stkPhone = normalizeMpesaPhone(body.stk_phone);
    const mpesaConfig = getMpesaConfig();
    if (!mpesaConfig.configured) {
      throw new AppError('M-Pesa is not configured. Add Daraja credentials in Settings.', 409, 'MPESA_NOT_CONFIGURED');
    }
    if (!mpesaConfig.stk_enabled) {
      throw new AppError('M-Pesa STK push is not enabled in Settings', 409, 'MPESA_NOT_ENABLED');
    }
  }
  // With STK push, no sale_payments are inserted now — the Daraja callback records them.
  const payments = stkPushRequested ? [] : (body.payments || []);
  if (!Array.isArray(payments)) throw new AppError('Invalid payments', 400, 'VALIDATION');
  if (!stkPushRequested && !isCredit && payments.length === 0) throw new AppError('At least one payment is required', 400, 'VALIDATION');
  for (const payment of payments) {
    if (!TENDER_METHODS.includes(payment.method)) throw new AppError(`Invalid payment method: ${payment.method}`, 400, 'VALIDATION');
    if (!(Number(payment.amount) > 0)) throw new AppError('Payment amounts must be greater than zero', 400, 'VALIDATION');
    if (payment.method === 'MPESA' && !String(payment.reference || '').trim()) {
      throw new AppError('M-Pesa transactions require a reference number', 400, 'VALIDATION');
    }
  }

  const settings = getSettings();
  const branchId = resolveBranch(req, body.branch_id);
  const requireShift = ['1', 'true', 'yes'].includes(String(settings.requireShift ?? process.env.ELYTEPOS_REQUIRE_SHIFT ?? getEdition().requireShift ?? 'false').toLowerCase());
  if (requireShift && !activeShift(req.user.id, branchId)) {
    throw new AppError('Start a shift before making sales', 409, 'NO_OPEN_SHIFT');
  }
  const normalized = [];
  for (const item of items) {
    const product = get('SELECT * FROM products WHERE id = ? AND is_active = 1', item.product_id);
    if (!product) throw new AppError(`Product ID ${item.product_id} is not available`, 404, 'NOT_FOUND');
    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) throw new AppError(`Invalid quantity for ${product.name}`, 400, 'VALIDATION');
    const available = branchStock(product.id, branchId);
    if (product.track_stock && qty > available && !settings.allowNegativeStock) {
      throw new AppError(`Insufficient stock for ${product.name}. Available: ${available}`, 409, 'INSUFFICIENT_STOCK');
    }
    const unitPrice = item.unit_price !== undefined && item.unit_price !== '' ? Number(item.unit_price) : product.selling_price;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new AppError(`Invalid price for ${product.name}`, 400, 'VALIDATION');
    const lineDiscount = money(Number(item.discount) || 0);
    const lineTotal = money(qty * unitPrice - lineDiscount);
    normalized.push({ product, quantity: qty, unitPrice: money(unitPrice), discount: lineDiscount, lineTotal });
  }

  const subtotal = money(normalized.reduce((sum, item) => sum + item.lineTotal, 0));
  const discount = money(Number(body.discount) || 0);
  const taxable = Math.max(0, subtotal - discount);
  const taxRate = Number(settings.taxRate) || 0;
  const tax = money(taxable * taxRate);
  const total = money(taxable + tax);
  const profit = money(normalized.reduce((sum, item) => sum + (item.unitPrice - item.product.cost_price) * item.quantity, 0) - discount);

  const tendered = money(payments.reduce((sum, p) => sum + Number(p.amount), 0));
  if (!stkPushRequested && !isCredit && tendered + 0.005 < total) {
    throw new AppError(`Payment is short by ${money(total - tendered)}`, 400, 'INSUFFICIENT_PAYMENT');
  }
  if (!stkPushRequested && isCredit && tendered > total + 0.005) {
    throw new AppError('Amount paid cannot exceed the sale total', 400, 'VALIDATION');
  }
  const amountPaid = stkPushRequested ? 0 : (isCredit ? tendered : total);
  const creditBalance = stkPushRequested ? 0 : (isCredit ? money(Math.max(0, total - amountPaid)) : 0);
  const paymentStatus = stkPushRequested
    ? 'UNPAID'
    : (!isCredit ? 'PAID' : (creditBalance <= 0 ? 'PAID' : (amountPaid > 0 ? 'PARTIAL' : 'UNPAID')));

  if (body.customer_id) {
    const customer = get('SELECT id FROM customers WHERE id = ?', body.customer_id);
    if (!customer) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  }

  const invoiceNo = nextInvoiceNumber(settings.invoicePrefix || 'POS');
  let stkResult = null;
  if (stkPushRequested) {
    stkResult = await stkPush({
      phone: stkPhone,
      amount: total,
      orderRef: invoiceNo,
      description: 'ElytePOS Sale'
    });
  }

  const saleId = transaction(() => {
    const now = new Date().toISOString();
    const result = run(
      `INSERT INTO sales (invoice_no, customer_id, user_id, branch_id, subtotal, discount, tax, total, profit, status,
        is_credit, amount_paid, credit_balance, payment_status, credit_note, notes, mpesa_checkout_id, mpesa_status,
        sale_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      invoiceNo, body.customer_id || null, req.user.id, branchId, subtotal, discount, tax, total, profit,
      isCredit ? 1 : 0, amountPaid, creditBalance, paymentStatus, body.credit_note || '',
      body.notes || '', stkResult ? stkResult.checkoutRequestId : null,
      stkPushRequested ? 'PENDING' : 'NONE', now, now, now
    );
    const id = Number(result.lastInsertRowid);

    for (const item of normalized) {
      run(
        `INSERT INTO sale_items (sale_id, product_id, product_name, sku, quantity, unit_price, unit_cost, discount, line_total, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, item.product.id, item.product.name, item.product.sku, item.quantity, item.unitPrice,
        item.product.cost_price, item.discount, item.lineTotal, now
      );
      const balance = branchStock(item.product.id, branchId) - item.quantity;
      setBranchStock(item.product.id, branchId, balance);
      run(
        `INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
         VALUES (?, 'SALE', ?, ?, ?, ?, ?, ?, ?, ?)`,
        item.product.id, -item.quantity, balance, item.product.cost_price, invoiceNo, item.product.name, req.user.id, branchId, now
      );
    }

    for (const payment of payments) {
      run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
        id, payment.method, money(payment.amount), payment.reference || '', now);
    }
    return id;
  });

  audit(req.user, isCredit ? 'CREDIT_SALE' : 'SALE', 'sales', saleId,
    `${normalized.length} items, ${money(amountPaid)} paid${isCredit ? `, ${money(creditBalance)} on credit` : ''}${stkPushRequested ? ', M-Pesa STK push pending' : ''}`);

  const response = {
    success: true,
    message: stkResult
      ? 'Sale recorded. Waiting for M-Pesa payment confirmation…'
      : (isCredit ? 'Credit sale recorded' : 'Sale completed'),
    data: loadSale(saleId)
  };
  if (stkResult) {
    response.stk = {
      checkout_request_id: stkResult.checkoutRequestId,
      phone: stkResult.phone,
      amount: stkResult.amount,
      status: 'PENDING',
      mode: stkResult.mode,
      message: stkResult.customerMessage || 'STK push sent. Waiting for the customer to confirm on their phone.'
    };
    if (stkResult.mode === 'demo') scheduleDemoMpesaCallback(stkResult, invoiceNo);
  }
  res.status(201).json(response);

}));

/** In demo mode there is no real Daraja callback, so auto-confirm after the response is sent. */
function scheduleDemoMpesaCallback(stkResult, orderRef) {
  setTimeout(() => {
    try {
      applyMpesaCallback(parseStkCallback(buildDemoCallback({
        checkoutRequestId: stkResult.checkoutRequestId,
        amount: stkResult.amount,
        phone: stkResult.phone,
        orderRef
      })));
    } catch {
      /* Demo callback failed — never expose internals or crash the process. */
    }
  }, 1500).unref?.();
}

/** Apply a parsed Daraja callback to the matching sale, idempotently. */
export function applyMpesaCallback(result) {
  const checkoutId = String(result?.checkoutRequestId || '');
  if (!checkoutId) return { found: false };
  const sale = get('SELECT * FROM sales WHERE mpesa_checkout_id = ?', checkoutId);
  if (!sale) return { found: false, checkoutRequestId: checkoutId };
  if (sale.mpesa_status === 'PAID') return { found: true, saleId: sale.id, status: 'PAID', already_processed: true };

  const now = new Date().toISOString();
  if (result.status === 'PAID') {
    transaction(() => {
      run(
        `UPDATE sales SET mpesa_status = 'PAID', mpesa_receipt = ?, amount_paid = ?, credit_balance = 0,
         payment_status = 'PAID', updated_at = ? WHERE id = ?`,
        result.receipt || '', money(sale.total), now, sale.id
      );
      const existing = get(
        "SELECT id FROM sale_payments WHERE sale_id = ? AND method = 'MPESA' AND reference = ?",
        sale.id, result.receipt || ''
      );
      if (!existing) {
        run('INSERT INTO sale_payments (sale_id, method, amount, reference, created_at) VALUES (?, ?, ?, ?, ?)',
          sale.id, 'MPESA', money(sale.total), result.receipt || '', now);
      }
      run(
        `INSERT INTO audit_log (user_id, username, action, entity, entity_id, details, created_at)
         VALUES (NULL, 'MPESA_CALLBACK', 'MPESA_PAYMENT', 'sales', ?, ?, ?)`,
        String(sale.id), `${sale.invoice_no} paid via M-Pesa (${result.receipt || 'no receipt'})`, now
      );
    });
    return { found: true, saleId: sale.id, status: 'PAID', receipt: result.receipt || '' };
  }

  run("UPDATE sales SET mpesa_status = 'FAILED', updated_at = ? WHERE id = ?", now, sale.id);
  return { found: true, saleId: sale.id, status: 'FAILED' };
}

/** Public Daraja STK callback handler — mount at POST /api/mpesa/callback. */
export function handleMpesaCallback(req, res) {
  try {
    applyMpesaCallback(parseStkCallback(req.body));
  } catch {
    /* Still acknowledge Daraja so it does not retry indefinitely. */
  }
  return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
}

router.post('/:id/credit-payment', requirePermission('sales.read'), asyncHandler(async (req, res) => {
  const sale = loadSale(req.params.id);
  if (!sale) throw new AppError('Sale not found', 404, 'NOT_FOUND');
  if (!sale.is_credit) throw new AppError('This sale is not a credit sale', 400, 'NOT_CREDIT');
  if (sale.payment_status === 'PAID') throw new AppError('This credit sale is already fully paid', 409, 'ALREADY_PAID');
  const amount = money(Number(req.body?.amount));
  const method = req.body?.method || 'CASH';
  const reference = String(req.body?.reference || '').trim();
  if (!(amount > 0)) throw new AppError('Payment amount must be greater than zero', 400, 'VALIDATION');
  if (!TENDER_METHODS.includes(method)) throw new AppError('Invalid payment method', 400, 'VALIDATION');
  if (method === 'MPESA' && !reference) throw new AppError('M-Pesa payments require a reference', 400, 'VALIDATION');
  const outstanding = money(Number(sale.credit_balance || 0));
  if (amount > outstanding + 0.005) throw new AppError(`Amount exceeds outstanding balance of KSh ${outstanding.toFixed(2)}`, 400, 'OVERPAYMENT');

  const now = new Date().toISOString();
  const result = transaction(() => {
    const inserted = run(
      'INSERT INTO credit_payments (sale_id, amount, method, reference, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      sale.id, amount, method, reference, req.user.id, now
    );
    const amountPaid = money(Number(sale.amount_paid || 0) + amount);
    const balance = money(Math.max(0, outstanding - amount));
    run(`UPDATE sales SET amount_paid = ?, credit_balance = ?, payment_status = ?, updated_at = ? WHERE id = ?`,
      amountPaid, balance, balance <= 0 ? 'PAID' : 'PARTIAL', now, sale.id);
    return Number(inserted.lastInsertRowid);
  });
  audit(req.user, 'CREDIT_PAYMENT', 'sales', sale.id, `${amount} via ${method}${reference ? ` (${reference})` : ''}`);
  res.status(201).json({ success: true, message: 'Credit payment recorded', data: { payment_id: result, sale: loadSale(sale.id) } });
}));

function reverseSale(sale, status, action, reason) {
  return transaction(() => {
    const now = new Date().toISOString();
    run('UPDATE sales SET status = ?, notes = ?, updated_at = ? WHERE id = ?', status, `${sale.notes || ''}\n${action}: ${reason || ''}`.trim(), now, sale.id);
    for (const item of sale.items) {
      const product = get('SELECT id FROM products WHERE id = ?', item.product_id);
      if (!product) continue;
      const saleBranch = sale.branch_id || null;
      const balance = branchStock(item.product_id, saleBranch) + item.quantity;
      if (saleBranch) setBranchStock(item.product_id, saleBranch, balance);
      run(
        `INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        item.product_id, action === 'VOID' ? 'VOID' : 'RETURN', item.quantity, balance,
        item.unit_cost, sale.invoice_no, `${action} — ${reason || ''}`, null, saleBranch, now
      );
    }
  });
}

router.post('/:id/void', requirePermission('sales.void'), asyncHandler(async (req, res) => {
  const sale = loadSale(req.params.id);
  if (!sale) throw new AppError('Sale not found', 404, 'NOT_FOUND');
  if (sale.status !== 'COMPLETED') throw new AppError(`Only completed sales can be voided (status: ${sale.status})`, 409, 'INVALID_STATE');
  reverseSale(sale, 'VOIDED', 'VOID', req.body?.reason);
  audit(req.user, 'VOID_SALE', 'sales', sale.id, `${sale.invoice_no} — ${req.body?.reason || ''}`);
  res.json({ success: true, message: `${sale.invoice_no} was voided and stock restored`, data: loadSale(sale.id) });
}));

router.post('/:id/refund', requirePermission('sales.refund'), asyncHandler(async (req, res) => {
  const sale = loadSale(req.params.id);
  if (!sale) throw new AppError('Sale not found', 404, 'NOT_FOUND');
  if (sale.status !== 'COMPLETED') throw new AppError(`Only completed sales can be refunded (status: ${sale.status})`, 409, 'INVALID_STATE');
  reverseSale(sale, 'REFUNDED', 'REFUND', req.body?.reason);
  audit(req.user, 'REFUND_SALE', 'sales', sale.id, `${sale.invoice_no} — ${req.body?.reason || ''}`);
  res.json({ success: true, message: `${sale.invoice_no} was refunded and stock restored`, data: loadSale(sale.id) });
}));

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

router.get('/:id/receipt', requirePermission('sales.read'), asyncHandler(async (req, res) => {
  const sale = loadSale(req.params.id);
  if (!sale) throw new AppError('Sale not found', 404, 'NOT_FOUND');
  const settings = getSettings();
  const currency = settings.currencySymbol || 'KSh';
  const fmt = value => `${currency} ${Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (req.query.format === 'html' || req.query.print === '1') {
    const rows = sale.items.map(item => `<tr><td>${escapeHtml(item.product_name)}</td><td style="text-align:right">${item.quantity}</td><td style="text-align:right">${fmt(item.unit_price)}</td><td style="text-align:right">${fmt(item.line_total)}</td></tr>`).join('');
    const pays = sale.payments.map(p => `<div><span>${escapeHtml(p.method)}</span><span style="float:right">${fmt(p.amount)}</span>${p.reference ? `<div style="font-size:11px;color:#555">Ref: ${escapeHtml(p.reference)}</div>` : ''}</div>`).join('');
    return res.type('html').send(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(sale.invoice_no)}</title>
      <style>body{font-family:Consolas,'Courier New',monospace;width:80mm;margin:0 auto;padding:8mm;color:#111}
      h1{font-size:18px;margin:0 0 2px;text-align:center}h2{font-size:13px;margin:0;text-align:center;font-weight:normal}
      .center{text-align:center}.line{border-top:1px dashed #999;margin:8px 0}table{width:100%;border-collapse:collapse;font-size:12px}
      td{padding:2px 0}.total{font-weight:bold;font-size:14px}small{font-size:11px;color:#555}
      .powered{font-weight:bold;font-size:11px;letter-spacing:.3px;margin-top:4px}
      @media print{@page{size:80mm auto;margin:0}}</style></head><body>
      <h1>${escapeHtml(settings.businessName)}</h1><h2>${escapeHtml(settings.address)}</h2>
      ${settings.phone ? `<div class="center">Tel: ${escapeHtml(settings.phone)}</div>` : ''}
      <div class="line"></div><div>Invoice: <b>${escapeHtml(sale.invoice_no)}</b></div>
      <div>Date: ${escapeHtml(dayjs(sale.sale_date).format('YYYY-MM-DD HH:mm'))}</div>
      <div>Cashier: ${escapeHtml(sale.cashier_name || sale.cashier)}</div>
      <div>Branch: ${escapeHtml(sale.branch_name || 'Main Branch')}</div>
      ${sale.customer_name ? `<div>Customer: ${escapeHtml(sale.customer_name)}</div>` : ''}
      <div class="line"></div><table><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="line"></div><div>Subtotal: <span style="float:right">${fmt(sale.subtotal)}</span></div>
      ${sale.discount ? `<div>Discount: <span style="float:right">-${fmt(sale.discount)}</span></div>` : ''}
      ${sale.tax ? `<div>${escapeHtml(settings.taxLabel || 'Tax')}: <span style="float:right">${fmt(sale.tax)}</span></div>` : ''}
      <div class="total">TOTAL: <span style="float:right">${fmt(sale.total)}</span></div><div class="line"></div>${pays}
      ${sale.is_credit ? `<div><b>CREDIT SALE</b> — Paid: ${fmt(sale.amount_paid || 0)} · Balance due: <b>${fmt(sale.credit_balance || 0)}</b></div><div class="line"></div>` : ''}
      ${sale.change > 0 ? `<div>Change: <span style="float:right">${fmt(sale.change)}</span></div>` : ''}
      <div class="line"></div>
      ${settings.receiptFooter ? `<div class="center small">${escapeHtml(settings.receiptFooter)}</div>` : ''}
      <div class="center powered">${escapeHtml(RECEIPT_POWERED_BY)}</div>
      <div class="center small">${escapeHtml(RECEIPT_POWERED_BY_CONTACT)}</div>
      <div class="center small">${escapeHtml(settings.businessName)} — ${escapeHtml(sale.status)}</div>
      <script>window.addEventListener('load',()=>{setTimeout(()=>window.print(),250)})</script></body></html>`);
  }

  res.json({ success: true, data: { sale, settings, currency } });
}));

export default router;
