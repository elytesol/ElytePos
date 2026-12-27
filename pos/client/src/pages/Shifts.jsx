import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  Download,
  FileText,
  Play,
  Plus,
  Receipt,
  Square,
  Trash2,
  Wallet
} from 'lucide-react';
import { api, formatDateTime, formatMoney, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { useBranch } from '../context/BranchContext';
import ButtonConfirm from '../components/ConfirmDialog';
import DateRangePicker, { rangeForPreset } from '../components/DateRangePicker';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';
import KpiCard from '../components/KpiCard';

const TABS = [
  { key: 'current', label: 'Current shift', icon: Clock },
  { key: 'expenses', label: 'Expenses', icon: Wallet },
  { key: 'reports', label: 'Shift reports', icon: FileText }
];

function affectedRows(rows) {
  return rows.filter(row => {
    const qty = Number(row.quantity) || 0;
    const opening = Number(row.opening_quantity || 0);
    const sold = Number(row.sold_quantity || 0);
    const movements = (row.other_movements || []).reduce((sum, m) => sum + Number(m.quantity || 0), 0);
    const affected = opening > 0 || sold > 0 || movements !== 0 || (row.other_movements || []).length > 0;
    return qty > 0 && affected;
  });
}

function ReportView({ report }) {
  if (!report) return null;
  const { shift, collections, expenses, netCollection, stock } = report;
  const rows = affectedRows(stock.closing);
  return (
    <div className="shift-report">
      <div className="report-banner">
        <div><strong>{shift.cashier_name || shift.cashier?.full_name || shift.cashier?.username}</strong> · {shift.branch_name || 'Branch'}</div>
        <div>Started {formatDateTime(shift.started_at)} · {shift.ended_at ? `Ended ${formatDateTime(shift.ended_at)}` : 'Still open'} · {shift.duration_minutes} min</div>
        <div className="row-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => downloadReport(report)}>
            <Download size={16} /> CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => downloadPdf(report)}>
            <FileText size={16} /> PDF
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Total collection" value={formatMoney(collections.revenue)} sublabel={`${collections.transactions} sales`} icon={Receipt} />
        <KpiCard label="Cash" value={formatMoney(collections.cash)} sublabel="Cash tenders" icon={Wallet} />
        <KpiCard label="M-Pesa" value={formatMoney(collections.mpesa)} sublabel="M-Pesa tenders" icon={ArrowUpCircle} tone="emerald" />
        <KpiCard label="Expenses" value={formatMoney(expenses.total)} sublabel={`${expenses.items.length} entries`} icon={ArrowDownCircle} />
        <KpiCard label="Net collection" value={formatMoney(netCollection)} sublabel="Sales minus expenses" icon={Wallet} tone="emerald" />
      </div>

      <div className="two-column-grid">
        <div className="card">
          <div className="card-header"><div><h3>Payments collected</h3></div></div>
          <table className="compact-table">
            <thead><tr><th>Method</th><th>Transactions</th><th>Amount</th></tr></thead>
            <tbody>
              {collections.payments.length ? collections.payments.map(p => (
                <tr key={p.method}><td>{p.method}</td><td>{p.count}</td><td>{formatMoney(p.amount)}</td></tr>
              )) : <tr><td colSpan={3} className="muted">No collections</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-header"><div><h3>Expenses by category</h3></div></div>
          <table className="compact-table">
            <thead><tr><th>Category</th><th>Amount</th></tr></thead>
            <tbody>
              {Object.entries(expenses.byCategory).length ? Object.entries(expenses.byCategory).map(([category, amount]) => (
                <tr key={category}><td>{category}</td><td>{formatMoney(amount)}</td></tr>
              )) : <tr><td colSpan={2} className="muted">No expenses</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div><h3>Stock as at shift ending</h3><p className="muted">Opening {stock.openingSummary.units} units · Closing {stock.closingSummary.units} units · Retail value {formatMoney(stock.closingSummary.retailValue)} · {rows.length} product{rows.length === 1 ? '' : 's'} with stock affected</p></div>
        </div>
        <div className="table-wrap" style={{ maxHeight: 380, overflow: 'auto' }}>
          <table className="compact-table">
            <thead><tr><th>Product</th><th>Opening stock</th><th>Sold</th><th>Other movements</th><th>Closing stock</th><th>Retail value</th></tr></thead>
            <tbody>
              {rows.length ? rows.map(row => {
                const other = (row.other_movements || []).reduce((sum, m) => sum + Number(m.quantity), 0);
                return (
                  <tr key={row.id}>
                    <td><strong>{row.name}</strong><small className="block muted mono">{row.sku}</small></td>
                    <td>{row.opening_quantity}</td>
                    <td className="text-danger">-{row.sold_quantity}</td>
                    <td>{other ? (other > 0 ? `+${other}` : other) : '—'}</td>
                    <td><strong>{row.quantity}</strong></td>
                    <td>{formatMoney(row.quantity * row.selling_price)}</td>
                  </tr>
                );
              }) : <tr><td colSpan={6} className="muted">No affected stock with a positive balance</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function downloadReport(report) {
  fetch(`/api/shifts/${report.shift.id}/report/download`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  })
    .then(async (response) => {
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shift-${report.shift.id}-report.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    })
    .catch((err) => toast.error(err.message));
}

function buildReportHtml(report) {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const moneyHtml = v => esc(formatMoney(v));
  const { shift, collections, expenses, netCollection, stock } = report;
  const rows = affectedRows(stock.closing);
  const stockRows = rows.map(row => {
    const other = (row.other_movements || []).reduce((sum, m) => sum + Number(m.quantity || 0), 0);
    return `<tr><td><b>${esc(row.name)}</b><br><small>${esc(row.sku || '')}</small></td>
      <td>${row.opening_quantity}</td><td>-${row.sold_quantity}</td><td>${other ? (other > 0 ? `+${other}` : other) : '—'}</td>
      <td><b>${row.quantity}</b></td><td>${moneyHtml(row.quantity * row.selling_price)}</td></tr>`;
  }).join('');
  const expenseRows = expenses.items.map(e => `<tr><td>${esc(formatDateTime(e.created_at))}</td><td>${esc(e.category)}</td><td>${esc(e.description || '')}</td><td>${esc(e.method)}</td><td>${moneyHtml(e.amount)}</td></tr>`).join('');

  return `<!doctype html><html><head><meta charset="utf-8"><title>Shift report ${esc(shift.invoice_no || shift.id)}</title>
  <style>
    body{font-family:Arial,sans-serif;color:#111;font-size:11px;margin:28px}
    h1{font-size:19px;margin:0 0 4px}h2{font-size:13px;margin:18px 0 8px;border-bottom:1px solid #ccc;padding-bottom:4px}
    .meta{color:#555;margin-bottom:14px}
    .kpis{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px}
    .kpi{border:1px solid #ddd;border-radius:6px;padding:8px 12px;min-width:130px}
    .kpi span{display:block;color:#666;font-size:9px;text-transform:uppercase}
    .kpi strong{font-size:14px}
    table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #ddd;padding:5px 6px;text-align:left}
    th{background:#f3f4f6}td:nth-child(n+2){text-align:right}
    .foot{margin-top:18px;color:#666;font-size:9px}
  </style></head><body>
  <h1>Bee Honey — Shift report #${shift.id}</h1>
  <div class="meta">${esc(shift.cashier_name || shift.cashier?.full_name || shift.cashier?.username || '')} · ${esc(shift.branch_name || 'Main Branch')}<br>
  Started ${esc(formatDateTime(shift.started_at))} · ${shift.ended_at ? `Ended ${esc(formatDateTime(shift.ended_at))}` : 'Still open'} · ${shift.duration_minutes} min</div>
  <div class="kpis">
    <div class="kpi"><span>Total collection</span><strong>${moneyHtml(collections.revenue)}</strong></div>
    <div class="kpi"><span>Cash</span><strong>${moneyHtml(collections.cash)}</strong></div>
    <div class="kpi"><span>M-Pesa</span><strong>${moneyHtml(collections.mpesa)}</strong></div>
    <div class="kpi"><span>Expenses</span><strong>${moneyHtml(expenses.total)}</strong></div>
    <div class="kpi"><span>Net collection</span><strong>${moneyHtml(netCollection)}</strong></div>
  </div>
  <h2>Expenses</h2>
  <table><thead><tr><th>Date &amp; time</th><th>Category</th><th>Description</th><th>Method</th><th>Amount</th></tr></thead>
  <tbody>${expenseRows || '<tr><td colspan="5">No expenses</td></tr>'}</tbody></table>
  <h2>Stock as at shift ending (affected products with positive balance)</h2>
  <table><thead><tr><th>Product</th><th>Opening</th><th>Sold</th><th>Other</th><th>Closing</th><th>Retail value</th></tr></thead>
  <tbody>${stockRows || '<tr><td colspan="6">No affected stock with a positive balance</td></tr>'}</tbody></table>
  <div class="foot">Generated ${esc(formatDateTime(new Date().toISOString()))} · ElytePOS by Elytesol Limited · elytesol.com · 0729161741</div>
  </body></html>`;
}

function downloadPdf(report) {
  const html = buildReportHtml(report);
  const name = `shift-${report.shift.id}-report.pdf`;
  if (window.elyteposDesktop?.savePdf) {
    window.elyteposDesktop.savePdf(html, name)
      .then(res => {
        if (res?.cancelled) return;
        if (res?.error) toast.error(res.error);
        else toast.success(`Saved ${res?.path || name}`);
      })
      .catch(err => toast.error(err.message || 'PDF export failed'));
    return;
  }
  // Fallback for browser access: open a printable report window.
  const win = window.open('', '_blank');
  if (!win) { toast.error('Allow pop-ups to print the PDF'); return; }
  win.document.write(html);
  win.document.close();
  setTimeout(() => win.print(), 300);
}

export default function Shifts() {
  const toast = useToast();
  const { has } = useAuth();
  const { branchId } = useBranch();
  const [tab, setTab] = useState('current');
  const [current, setCurrent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openingCash, setOpeningCash] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [closingCash, setClosingCash] = useState('');

  const [categories, setCategories] = useState([]);
  const [expenseForm, setExpenseForm] = useState({ category: 'Other', description: '', amount: '', method: 'CASH', reference: '' });
  const [expenses, setExpenses] = useState([]);
  const [expenseTotal, setExpenseTotal] = useState(0);

  const [range, setRange] = useState(() => rangeForPreset('30d'));
  const [shifts, setShifts] = useState([]);
  const [shiftsPage, setShiftsPage] = useState(1);
  const [shiftsPagination, setShiftsPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [reportModal, setReportModal] = useState(null);

  const branchParam = typeof branchId === 'number' ? branchId : undefined;

  const loadCurrent = useCallback(() => {
    let active = true;
    setLoading(true);
    api.get('/shifts/current', { branch_id: branchParam })
      .then(res => { if (active) setCurrent(res.data || null); })
      .catch(err => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [branchParam, toast]);

  const loadExpenses = useCallback(() => {
    api.get('/expenses', { shift_id: current?.shift?.id || undefined, limit: 100 })
      .then(res => { setExpenses(res.data || []); setExpenseTotal(res.totals?.total || 0); })
      .catch(err => toast.error(err.message));
  }, [current?.shift?.id, toast]);

  const loadShifts = useCallback(() => {
    api.get('/shifts', {
      from: range.from, to: range.to, from_time: range.from_time, to_time: range.to_time,
      branch_id: branchParam, page: shiftsPage, limit: 20
    })
      .then(res => { setShifts(res.data || []); setShiftsPagination(res.pagination || { page: 1, pages: 1, total: 0 }); })
      .catch(err => toast.error(err.message));
  }, [range, shiftsPage, branchParam, toast]);

  useEffect(() => { loadCurrent(); }, [loadCurrent]);
  useEffect(() => { api.get('/expenses/categories').then(res => setCategories(res.data || [])).catch(() => {}); }, []);
  useEffect(() => { loadExpenses(); }, [loadExpenses]);
  useEffect(() => { if (tab === 'reports') loadShifts(); }, [tab, loadShifts]);

  const startShift = async () => {
    setSaving(true);
    try {
      const res = await api.post('/shifts/start', { opening_cash: openingCash || 0, notes, branch_id: branchParam });
      setCurrent(res.data);
      setOpeningCash('');
      setNotes('');
      toast.success('Shift started — opening stock captured');
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const endShift = async () => {
    setSaving(true);
    try {
      const res = await api.post(`/shifts/${current.shift.id}/end`, { closing_cash: closingCash || undefined });
      setCurrent(null);
      setConfirmEnd(false);
      setClosingCash('');
      toast.success('Shift ended — report ready');
      setReportModal(res.data);
      loadShifts();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const addExpense = async (event) => {
    event.preventDefault();
    if (!(Number(expenseForm.amount) > 0)) { toast.error('Enter an amount greater than zero'); return; }
    setSaving(true);
    try {
      const res = await api.post('/expenses', {
        ...expenseForm,
        amount: Number(expenseForm.amount),
        shift_id: current?.shift?.id || undefined
      });
      toast.success(res.message || 'Expense recorded');
      setExpenseForm({ category: 'Other', description: '', amount: '', method: 'CASH', reference: '' });
      loadExpenses();
      loadCurrent();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const removeExpense = async (id) => {
    try {
      const res = await api.del(`/expenses/${id}`);
      toast.success(res.message || 'Expense removed');
      loadExpenses();
      loadCurrent();
    } catch (err) { toast.error(err.message); }
  };

  const openReport = async (shiftId) => {
    try {
      const res = await api.get(`/shifts/${shiftId}/report`);
      setReportModal(res.data);
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Shifts & expenses</h1><p className="muted">Open and close shifts, record expenses and review shift reports.</p></div>
        <div className="tab-switcher">
          {TABS.filter(item => item.key !== 'expenses' || has('expenses.read')).map(item => {
            const Icon = item.icon;
            return (
              <button key={item.key} className={`btn ${tab === item.key ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setTab(item.key)}>
                <Icon size={15} /> {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="card panel-loading"><Spinner label="Loading shift…" /></div>
      ) : tab === 'current' ? (
        !current ? (
          <div className="card start-shift-card">
            <div className="card-header"><div><h2>Start a new shift</h2><p className="muted">Opening stock is captured automatically when your shift begins.</p></div></div>
            <div className="form-grid">
              <label className="field"><span>Opening cash (KSh)</span><input type="number" min="0" step="0.01" value={openingCash} onChange={e => setOpeningCash(e.target.value)} placeholder="0.00" /></label>
              <label className="field"><span>Notes</span><input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional" /></label>
              <div className="field-full">
                <button className="btn btn-primary" disabled={saving || !has('shifts.write')} onClick={startShift}>
                  <Play size={16} /> {saving ? 'Starting…' : 'Start shift'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="kpi-grid">
              <KpiCard label="Total collection" value={formatMoney(current.collections.revenue)} sublabel={`${current.collections.transactions} sales`} icon={Receipt} />
              <KpiCard label="M-Pesa" value={formatMoney(current.collections.mpesa)} sublabel="M-Pesa payments" icon={ArrowUpCircle} tone="emerald" />
              <KpiCard label="Expenses" value={formatMoney(current.expenses.total)} sublabel={`${current.expenses.items.length} entries`} icon={ArrowDownCircle} />
              <KpiCard label="Net collection" value={formatMoney(current.netCollection)} sublabel="Sales minus expenses" icon={Wallet} tone="emerald" />
            </div>

            <div className="card">
              <div className="card-header">
                <div><h2>Stock available at shift starting</h2><p className="muted">{current.stock.openingSummary.units} units · Retail value {formatMoney(current.stock.openingSummary.retailValue)} · Started {formatDateTime(current.shift.started_at)}</p></div>
                {has('shifts.write') && <button className="btn btn-secondary btn-sm" onClick={() => setConfirmEnd(true)}><Square size={15} /> End shift</button>}
              </div>
              <div className="table-wrap" style={{ maxHeight: 420, overflow: 'auto' }}>
                <table className="compact-table">
                  <thead><tr><th>Product</th><th>Opening stock</th><th>Sold so far</th><th>Current stock</th><th>Price</th></tr></thead>
                  <tbody>
                    {current.stock.closing.map(row => (
                      <tr key={row.id}>
                        <td><strong>{row.name}</strong><small className="block muted mono">{row.sku}</small></td>
                        <td>{row.opening_quantity}</td>
                        <td className="text-danger">-{row.sold_quantity}</td>
                        <td><strong>{row.quantity}</strong></td>
                        <td>{formatMoney(row.selling_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      ) : tab === 'expenses' ? (
        <>
          {has('expenses.write') && (
            <div className="card">
              <div className="card-header"><div><h2>Record an expense</h2><p className="muted">Cash or M-Pesa payments made during the shift.</p></div></div>
              <form onSubmit={addExpense} className="form-grid">
                <label className="field"><span>Category</span>
                  <select value={expenseForm.category} onChange={e => setExpenseForm(f => ({ ...f, category: e.target.value }))}>
                    {(categories.length ? categories : ['Other']).map(category => <option key={category} value={category}>{category}</option>)}
                  </select>
                </label>
                <label className="field"><span>Amount (KSh) *</span><input type="number" min="0.01" step="0.01" value={expenseForm.amount} onChange={e => setExpenseForm(f => ({ ...f, amount: e.target.value }))} /></label>
                <label className="field"><span>Payment method</span>
                  <select value={expenseForm.method} onChange={e => setExpenseForm(f => ({ ...f, method: e.target.value }))}>
                    <option value="CASH">Cash</option><option value="MPESA">M-Pesa</option>
                    <option value="BANK">Bank</option><option value="OTHER">Other</option>
                  </select>
                </label>
                <label className="field"><span>M-Pesa reference</span><input value={expenseForm.reference} onChange={e => setExpenseForm(f => ({ ...f, reference: e.target.value }))} placeholder="Required for M-Pesa" /></label>
                <label className="field field-full"><span>Description</span><input value={expenseForm.description} onChange={e => setExpenseForm(f => ({ ...f, description: e.target.value }))} placeholder="e.g. Diesel for generator" /></label>
                <div className="field-full"><button className="btn btn-primary" disabled={saving}><Plus size={16} /> {saving ? 'Saving…' : 'Add expense'}</button></div>
              </form>
            </div>
          )}
          <div className="card">
            <div className="card-header"><div><h2>Expenses</h2><p className="muted">Total {formatMoney(expenseTotal)} · {current?.shift ? 'Current shift' : 'All recorded'}</p></div></div>
            {expenses.length ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Date & time</th><th>Category</th><th>Description</th><th>Method</th><th>Reference</th><th>Recorded by</th><th className="text-right">Amount</th><th /></tr></thead>
                  <tbody>
                    {expenses.map(expense => (
                      <tr key={expense.id}>
                        <td>{formatDateTime(expense.created_at)}</td>
                        <td>{expense.category}</td>
                        <td>{expense.description || '—'}</td>
                        <td><span className={`badge ${expense.method === 'MPESA' ? 'badge-success' : 'badge-muted'}`}>{expense.method}</span></td>
                        <td className="mono">{expense.reference || '—'}</td>
                        <td>{expense.recorded_by || '—'}</td>
                        <td className="text-right"><strong>{formatMoney(expense.amount)}</strong></td>
                        <td className="text-right">{has('expenses.write') && <button className="btn btn-icon danger-icon" onClick={() => removeExpense(expense.id)} title="Remove"><Trash2 size={15} /></button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState icon={Wallet} title="No expenses recorded" description="Record cash and M-Pesa expenses above." />}
          </div>
        </>
      ) : (
        <>
          <div className="card"><div className="filters-bar"><DateRangePicker value={range} onChange={r => { setRange(r); setShiftsPage(1); }} /></div></div>
          <div className="card">
            <div className="card-header"><div><h2>Shift history</h2><p className="muted">Filter by date and time, then open a full report.</p></div></div>
            {shifts.length ? (
              <>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Started</th><th>Ended</th><th>Cashier</th><th>Branch</th><th>Status</th><th>Expenses</th><th className="text-right">Report</th></tr></thead>
                    <tbody>
                      {shifts.map(shift => (
                        <tr key={shift.id}>
                          <td>{formatDateTime(shift.started_at)}</td>
                          <td>{shift.ended_at ? formatDateTime(shift.ended_at) : '—'}</td>
                          <td><strong>{shift.cashier_name || shift.username}</strong></td>
                          <td>{shift.branch_name || '—'}</td>
                          <td><span className={`badge ${shift.status === 'OPEN' ? 'badge-warning' : 'badge-success'}`}>{shift.status}</span></td>
                          <td>{formatMoney(shift.expenses_total)}</td>
                          <td className="text-right"><button className="btn btn-secondary btn-sm" onClick={() => openReport(shift.id)}><FileText size={15} /> View</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination {...shiftsPagination} limit={20} onChange={setShiftsPage} />
              </>
            ) : <EmptyState icon={Clock} title="No shifts in this period" />}
          </div>
        </>
      )}

      <ButtonConfirm
        open={confirmEnd}
        title="End this shift?"
        message="Ending the shift captures the stock as at shift ending and generates the shift report. Sales will be blocked until a new shift is started."
        confirmLabel="End shift"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={endShift}
      />

      <Modal open={Boolean(reportModal)} onClose={() => setReportModal(null)} title="Shift report" size="xl">
        <ReportView report={reportModal} />
      </Modal>
    </div>
  );
}
