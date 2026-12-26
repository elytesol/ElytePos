import { Router } from 'express';
import dayjs from 'dayjs';
import { all, get } from '../db/database.js';
import { requireAuth, requirePermission, canManageAllBranches } from '../middleware/auth.js';
import { asyncHandler, dateRange, money } from '../utils/http.js';
import { getStockValuation } from '../utils/valuation.js';

const router = Router();
router.use(requireAuth, requirePermission('reports.read'));

function branchWhere(req, alias = 's') {
  const requested = req.query.branch_id;
  if (requested && requested !== 'all') return { sql: ` AND ${alias}.branch_id = ?`, params: [requested] };
  if (!canManageAllBranches(req) && req.auth.branchId) return { sql: ` AND ${alias}.branch_id = ?`, params: [req.auth.branchId] };
  return { sql: '', params: [] };
}

function periodWhere(range, branch) {
  return {
    sql: `s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}`,
    params: [range.from, range.to, ...branch.params]
  };
}

function previousRange(range) {
  const days = dayjs(range.to).diff(dayjs(range.from), 'day') + 1;
  const to = dayjs(range.from).subtract(1, 'millisecond');
  const from = to.subtract(days - 1, 'day').startOf('day');
  return { from: from.toISOString(), to: to.toISOString() };
}

function summary(range, req) {
  const branch = branchWhere(req);
  const itemsBranch = branchWhere(req, 's2');
  const where = periodWhere(range, branch);
  const row = get(
    `SELECT COALESCE(SUM(s.total),0) AS revenue, COALESCE(SUM(s.profit),0) AS profit,
            COUNT(*) AS transactions, COALESCE(AVG(s.total),0) AS avg_basket,
            (SELECT COALESCE(SUM(si.quantity),0) FROM sale_items si JOIN sales s2 ON s2.id = si.sale_id
             WHERE s2.status = 'COMPLETED' AND s2.sale_date >= ? AND s2.sale_date <= ?${itemsBranch.sql}) AS items_sold
     FROM sales s WHERE ${where.sql}`,
    range.from, range.to, ...itemsBranch.params, ...where.params
  );
  return {
    revenue: money(row.revenue),
    profit: money(row.profit),
    transactions: row.transactions,
    avgBasket: money(row.avg_basket),
    itemsSold: row.items_sold
  };
}

function dailyCollections(range, req) {
  const branch = branchWhere(req);
  const where = periodWhere(range, branch);
  const rows = all(
    `SELECT d.date, d.transactions, d.revenue, d.profit,
            COALESCE(p.cash, 0) AS cash, COALESCE(p.mpesa, 0) AS mpesa, COALESCE(p.other, 0) AS other
     FROM (
       SELECT substr(s.sale_date,1,10) AS date, COUNT(*) AS transactions,
              COALESCE(SUM(s.total),0) AS revenue, COALESCE(SUM(s.profit),0) AS profit
       FROM sales s WHERE ${where.sql}
       GROUP BY substr(s.sale_date,1,10)
     ) d
     LEFT JOIN (
       SELECT substr(s.sale_date,1,10) AS date,
              COALESCE(SUM(CASE WHEN sp.method = 'CASH' THEN sp.amount ELSE 0 END),0) AS cash,
              COALESCE(SUM(CASE WHEN sp.method = 'MPESA' THEN sp.amount ELSE 0 END),0) AS mpesa,
              COALESCE(SUM(CASE WHEN sp.method NOT IN ('CASH','MPESA') THEN sp.amount ELSE 0 END),0) AS other
       FROM sale_payments sp JOIN sales s ON s.id = sp.sale_id
       WHERE ${where.sql}
       GROUP BY substr(s.sale_date,1,10)
     ) p ON p.date = d.date
     ORDER BY d.date`,
    ...where.params, ...where.params
  );
  return rows.map(row => ({
    date: row.date,
    transactions: row.transactions,
    revenue: money(row.revenue),
    profit: money(row.profit),
    cash: money(row.cash),
    mpesa: money(row.mpesa),
    other: money(row.other)
  }));
}

function fastMovers(range, req, limit = 10) {
  const branch = branchWhere(req);
  const rows = all(
    `SELECT si.product_id, si.product_name, SUM(si.quantity) AS quantity,
            SUM(si.line_total) AS revenue, SUM((si.unit_price - si.unit_cost) * si.quantity) AS profit,
            COUNT(DISTINCT si.sale_id) AS transactions
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     GROUP BY si.product_id, si.product_name
     ORDER BY quantity DESC, revenue DESC LIMIT ?`,
    range.from, range.to, ...branch.params, limit
  );
  return rows.map(row => ({ ...row, quantity: Number(row.quantity), revenue: money(row.revenue), profit: money(row.profit) }));
}

function categorySales(range, req) {
  const branch = branchWhere(req);
  return all(
    `SELECT COALESCE(c.name, 'Uncategorised') AS name, SUM(si.quantity) AS quantity, SUM(si.line_total) AS revenue
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     LEFT JOIN products p ON p.id = si.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     GROUP BY c.name ORDER BY revenue DESC`,
    range.from, range.to, ...branch.params
  ).map(row => ({ ...row, revenue: money(row.revenue), quantity: Number(row.quantity) }));
}

function paymentMethods(range, req) {
  const branch = branchWhere(req);
  return all(
    `SELECT sp.method, COUNT(*) AS count, COALESCE(SUM(sp.amount),0) AS amount
     FROM sale_payments sp JOIN sales s ON s.id = sp.sale_id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     GROUP BY sp.method ORDER BY amount DESC`,
    range.from, range.to, ...branch.params
  ).map(row => ({ ...row, amount: money(row.amount) }));
}

function hourlySales(range, req) {
  const branch = branchWhere(req);
  return all(
    `SELECT CAST(strftime('%H', s.sale_date) AS INTEGER) AS hour, COUNT(*) AS transactions, COALESCE(SUM(s.total),0) AS revenue
     FROM sales s WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     GROUP BY hour ORDER BY hour`,
    range.from, range.to, ...branch.params
  ).map(row => ({ ...row, revenue: money(row.revenue) }));
}

function branchPerformance(range, req) {
  return all(
    `SELECT b.id, b.name, b.code, COUNT(s.id) AS transactions,
            COALESCE(SUM(s.total),0) AS revenue, COALESCE(SUM(s.profit),0) AS profit,
            COALESCE(AVG(s.total),0) AS avg_basket
     FROM branches b
     LEFT JOIN sales s ON s.branch_id = b.id AND s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?
     WHERE b.is_active = 1
     GROUP BY b.id ORDER BY revenue DESC`,
    range.from, range.to
  ).map(row => ({ ...row, revenue: money(row.revenue), profit: money(row.profit), avgBasket: money(row.avg_basket) }));
}

function branchComparison(range, previous, allowedBranchId = null) {
  const branches = all('SELECT id, name, code, is_main FROM branches WHERE is_active = 1 ORDER BY is_main DESC, name')
    .filter(branch => !allowedBranchId || Number(branch.id) === Number(allowedBranchId));
  const salesRows = all(
    `SELECT branch_id, COUNT(*) AS transactions, COALESCE(SUM(total),0) AS revenue,
            COALESCE(SUM(profit),0) AS profit, COALESCE(AVG(total),0) AS avg_basket
     FROM sales WHERE status = 'COMPLETED' AND sale_date >= ? AND sale_date <= ? GROUP BY branch_id`,
    range.from, range.to
  );
  const paymentRows = all(
    `SELECT s.branch_id, sp.method, COALESCE(SUM(sp.amount),0) AS amount
     FROM sale_payments sp JOIN sales s ON s.id = sp.sale_id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?
     GROUP BY s.branch_id, sp.method`,
    range.from, range.to
  );
  const itemRows = all(
    `SELECT s.branch_id, si.product_name, SUM(si.quantity) AS quantity
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?
     GROUP BY s.branch_id, si.product_name ORDER BY quantity DESC`,
    range.from, range.to
  );
  const previousRows = all(
    `SELECT branch_id, COALESCE(SUM(total),0) AS revenue
     FROM sales WHERE status = 'COMPLETED' AND sale_date >= ? AND sale_date <= ? GROUP BY branch_id`,
    previous.from, previous.to
  );

  const totals = { revenue: 0, profit: 0, transactions: 0, units: 0, cash: 0, mpesa: 0, other: 0 };
  const rows = branches.map(branch => {
    const sales = salesRows.find(row => Number(row.branch_id) === branch.id) || {};
    const methods = paymentRows.filter(row => Number(row.branch_id) === branch.id);
    const top = itemRows.find(row => Number(row.branch_id) === branch.id);
    const cash = methods.filter(row => row.method === 'CASH').reduce((sum, row) => sum + row.amount, 0);
    const mpesa = methods.filter(row => row.method === 'MPESA').reduce((sum, row) => sum + row.amount, 0);
    const other = methods.filter(row => !['CASH', 'MPESA'].includes(row.method)).reduce((sum, row) => sum + row.amount, 0);
    const units = itemRows.filter(row => Number(row.branch_id) === branch.id).reduce((sum, row) => sum + row.quantity, 0);
    const revenue = sales.revenue || 0;
    const previousRevenue = previousRows.find(row => Number(row.branch_id) === branch.id)?.revenue || 0;
    totals.revenue += revenue;
    totals.profit += sales.profit || 0;
    totals.transactions += sales.transactions || 0;
    totals.units += units;
    totals.cash += cash;
    totals.mpesa += mpesa;
    totals.other += other;
    return {
      id: branch.id,
      name: branch.name,
      code: branch.code,
      isMain: !!branch.is_main,
      revenue: money(revenue),
      profit: money(sales.profit || 0),
      transactions: sales.transactions || 0,
      avgBasket: money(sales.avg_basket || 0),
      marginPercent: revenue > 0 ? money((sales.profit || 0) / revenue * 100) : 0,
      units,
      cash: money(cash),
      mpesa: money(mpesa),
      other: money(other),
      topProduct: top?.product_name || '—',
      topProductQuantity: top?.quantity || 0,
      previousRevenue: money(previousRevenue),
      growthPercent: previousRevenue > 0 ? money((revenue - previousRevenue) / previousRevenue * 100) : 0
    };
  });

  rows.forEach(row => {
    row.sharePercent = totals.revenue > 0 ? money(row.revenue / totals.revenue * 100) : 0;
  });

  return {
    branches: rows,
    totals: {
      revenue: money(totals.revenue),
      profit: money(totals.profit),
      transactions: totals.transactions,
      avgBasket: totals.transactions ? money(totals.revenue / totals.transactions) : 0,
      marginPercent: totals.revenue ? money(totals.profit / totals.revenue * 100) : 0,
      units: totals.units,
      cash: money(totals.cash),
      mpesa: money(totals.mpesa),
      other: money(totals.other)
    }
  };
}

function lowStockCount(req) {
  const branchId = req.query.branch_id && req.query.branch_id !== 'all' ? req.query.branch_id : req.auth.branchId;
  if (!branchId) return get('SELECT COUNT(*) AS c FROM products WHERE is_active = 1 AND track_stock = 1 AND stock_quantity <= reorder_level').c;
  return get('SELECT COUNT(*) AS c FROM branch_stock bs JOIN products p ON p.id = bs.product_id WHERE bs.branch_id = ? AND p.is_active = 1 AND p.track_stock = 1 AND bs.quantity <= p.reorder_level', branchId).c;
}

router.get('/dashboard', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const current = summary(range, req);
  const previous = summary(previousRange(range), req);
  const change = previous.revenue > 0 ? money((current.revenue - previous.revenue) / previous.revenue * 100) : 0;
  const limit = Math.min(50, Number.parseInt(req.query.limit, 10) || 8);
  const branchId = req.query.branch_id && req.query.branch_id !== 'all' ? req.query.branch_id : null;
  const branchName = branchId ? get('SELECT name FROM branches WHERE id = ?', branchId)?.name : (canManageAllBranches(req) ? 'All branches' : req.auth.branchName);

  res.json({
    success: true,
    data: {
      period: { from: range.fromLabel, to: range.toLabel },
      branchId: branchId || req.auth.branchId,
      branchName: branchName || 'All branches',
      branches: branchPerformance(range, req),
      summary: {
        ...current,
        revenueChangePercent: change,
        lowStockCount: lowStockCount(req),
        voidedSales: (() => {
          const branch = branchWhere(req);
          return get(`SELECT COUNT(*) AS c FROM sales s WHERE s.status = 'VOIDED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}`,
            range.from, range.to, ...branch.params).c;
        })()
      },
      dailyCollections: dailyCollections(range, req),
      fastMovers: fastMovers(range, req, limit),
      salesByCategory: categorySales(range, req),
      paymentMethods: paymentMethods(range, req),
      hourlySales: hourlySales(range, req),
      lowStock: all(
        `SELECT p.name, bs.quantity AS stock_quantity, p.reorder_level, p.unit
         FROM branch_stock bs JOIN products p ON p.id = bs.product_id
         WHERE bs.branch_id = ? AND p.is_active = 1 AND p.track_stock = 1 AND bs.quantity <= p.reorder_level
         ORDER BY (bs.quantity - p.reorder_level) ASC LIMIT 8`,
        branchId || req.auth.branchId
      )
    }
  });
}));

router.get('/branch-comparison', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const data = branchComparison(range, previousRange(range), canManageAllBranches(req) ? null : req.auth.branchId);
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, ...data });
}));

router.get('/branch-performance', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: branchPerformance(range, req) });
}));

router.get('/fast-movers', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const limit = Math.min(100, Number.parseInt(req.query.limit, 10) || 20);
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: fastMovers(range, req, limit) });
}));

router.get('/daily-collections', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const rows = dailyCollections(range, req);
  const totals = rows.reduce((acc, row) => ({
    revenue: acc.revenue + row.revenue,
    cash: acc.cash + row.cash,
    mpesa: acc.mpesa + row.mpesa,
    other: acc.other + row.other,
    transactions: acc.transactions + row.transactions,
    profit: acc.profit + row.profit
  }), { revenue: 0, cash: 0, mpesa: 0, other: 0, transactions: 0, profit: 0 });
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: rows, totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, money(v)])) });
}));

router.get('/sales-by-category', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: categorySales(range, req) });
}));

router.get('/payment-methods', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: paymentMethods(range, req) });
}));

router.get('/hourly-sales', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: hourlySales(range, req) });
}));

router.get('/cashier-performance', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const branch = branchWhere(req);
  const rows = all(
    `SELECT u.id, u.full_name, u.username, COUNT(s.id) AS transactions,
            COALESCE(SUM(s.total),0) AS revenue, COALESCE(SUM(s.profit),0) AS profit,
            COALESCE(AVG(s.total),0) AS avg_basket
     FROM users u JOIN sales s ON s.user_id = u.id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     GROUP BY u.id ORDER BY revenue DESC`,
    range.from, range.to, ...branch.params
  ).map(row => ({ ...row, revenue: money(row.revenue), profit: money(row.profit), avgBasket: money(row.avg_basket) }));
  res.json({ success: true, period: { from: range.fromLabel, to: range.toLabel }, data: rows });
}));

router.get('/credits', asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const branch = branchWhere(req);
  const from = range.from;
  const to = range.to;

  const rows = all(
    `SELECT s.user_id, u.full_name, u.username,
            COUNT(*) AS credit_sales,
            COALESCE(SUM(s.total),0) AS credit_total,
            COALESCE(SUM(s.amount_paid),0) AS collected,
            COALESCE(SUM(s.credit_balance),0) AS outstanding,
            COALESCE(SUM(CASE WHEN s.payment_status = 'PAID' THEN 1 ELSE 0 END),0) AS settled_sales,
            COALESCE(SUM(CASE WHEN s.payment_status != 'PAID' THEN 1 ELSE 0 END),0) AS open_sales
     FROM sales s JOIN users u ON u.id = s.user_id
     WHERE s.is_credit = 1 AND s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     GROUP BY s.user_id ORDER BY outstanding DESC, credit_total DESC`,
    from, to, ...branch.params
  ).map(row => ({
    ...row,
    credit_total: money(row.credit_total),
    collected: money(row.collected),
    outstanding: money(row.outstanding)
  }));

  const sales = all(
    `SELECT s.id, s.invoice_no, s.sale_date, s.total, s.amount_paid, s.credit_balance, s.payment_status,
            s.credit_note, u.full_name AS offered_by, c.name AS customer_name, c.phone AS customer_phone,
            b.name AS branch_name
     FROM sales s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN customers c ON c.id = s.customer_id
     LEFT JOIN branches b ON b.id = s.branch_id
     WHERE s.is_credit = 1 AND s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     ORDER BY s.sale_date DESC`,
    from, to, ...branch.params
  );

  const payments = all(
    `SELECT cp.*, s.invoice_no, u.full_name AS recorded_by, s.user_id AS offered_by_user_id
     FROM credit_payments cp JOIN sales s ON s.id = cp.sale_id LEFT JOIN users u ON u.id = cp.user_id
     WHERE s.status = 'COMPLETED' AND s.sale_date >= ? AND s.sale_date <= ?${branch.sql}
     ORDER BY cp.created_at DESC`,
    from, to, ...branch.params
  );

  res.json({
    success: true,
    period: { from: range.fromLabel, to: range.toLabel },
    users: rows,
    sales,
    payments,
    totals: {
      credit_sales: sales.length,
      credit_total: money(rows.reduce((sum, r) => sum + r.credit_total, 0)),
      collected: money(rows.reduce((sum, r) => sum + r.collected, 0)),
      outstanding: money(rows.reduce((sum, r) => sum + r.outstanding, 0))
    }
  });
}));

router.get('/stock-valuation', asyncHandler(async (req, res) => {
  const branchId = req.query.branch_id && req.query.branch_id !== 'all' ? req.query.branch_id : null;
  res.json({ success: true, data: getStockValuation(branchId) });
}));

export default router;
