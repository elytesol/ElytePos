import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Banknote, Eye, Printer, ReceiptText, RotateCcw, Search, XCircle } from 'lucide-react';
import { api, formatDateTime, formatMoney } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import DateRangePicker from '../components/DateRangePicker';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import SaleReceipt from '../components/SaleReceipt';
import { StatusBadge } from '../components/Badges';

export default function Sales() {
  const toast = useToast();
  const { has } = useAuth();
  const [range, setRange] = useState(() => ({
    from: dayjs().subtract(29, 'day').format('YYYY-MM-DD'),
    to: dayjs().format('YYYY-MM-DD'),
    preset: '30d'
  }));
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState({ revenue: 0, profit: 0 });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [receiptId, setReceiptId] = useState(null);
  const [action, setAction] = useState(null); // { type: 'void' | 'refund', sale }
  const [creditTarget, setCreditTarget] = useState(null);
  const [creditForm, setCreditForm] = useState({ amount: '', method: 'CASH', reference: '' });
  const [creditSaving, setCreditSaving] = useState(false);

  const openCreditPayment = (sale) => {
    setCreditTarget(sale);
    setCreditForm({ amount: String(sale.credit_balance || 0), method: 'CASH', reference: '' });
  };

  const submitCreditPayment = async () => {
    setCreditSaving(true);
    try {
      const res = await api.post(`/sales/${creditTarget.id}/credit-payment`, {
        amount: Number(creditForm.amount), method: creditForm.method, reference: creditForm.reference
      });
      toast.success(res.message || 'Credit payment recorded');
      setCreditTarget(null);
      load();
    } catch (err) { toast.error(err.message); }
    finally { setCreditSaving(false); }
  };

  const load = () => {
    let active = true;
    setLoading(true);
    api.get('/sales', { from: range.from, to: range.to, from_time: range.from_time, to_time: range.to_time, status, search, page, limit: 15 })
      .then((res) => {
        if (!active) return;
        setData(res.data || []);
        setSummary(res.summary || { revenue: 0, profit: 0 });
        setPagination(res.pagination || { page, pages: 1, total: 0 });
      })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  useEffect(() => { load(); }, [range.from, range.to, status, search, page]);

  const openDetail = async (sale) => {
    setDetail(sale);
    setDetailLoading(true);
    try {
      const res = await api.get(`/sales/${sale.id}`);
      setDetail(res.data || sale);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const performAction = async (reason) => {
    if (!action) return;
    try {
      const res = await api.post(`/sales/${action.sale.id}/${action.type}`, { reason });
      toast.success(res.message || 'Sale updated');
      setAction(null);
      if (detail && detail.id === action.sale.id) {
        const refreshed = await api.get(`/sales/${detail.id}`);
        setDetail(refreshed.data || null);
      }
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Sales</h1><p className="muted">Every transaction, with receipts and refunds.</p></div>
        <div className="header-summary">
          <div><span>Revenue</span><strong className="text-emerald">{formatMoney(summary.revenue)}</strong></div>
          <div><span>Profit</span><strong>{formatMoney(summary.profit)}</strong></div>
        </div>
      </div>

      <div className="card">
        <div className="filters-bar filters-bar-wrap">
          <DateRangePicker value={range} onChange={(next) => { setRange(next); setPage(1); }} />
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="VOIDED">Voided</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <div className="input-with-icon search-input"><Search size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Invoice, customer or phone…" /></div>
        </div>

        {loading ? (
          <div className="panel-loading"><Spinner label="Loading sales…" /></div>
        ) : data.length === 0 ? (
          <EmptyState icon={ReceiptText} title="No sales found" description="Try a different date range or status." />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Cashier</th><th>Payments</th><th>Total</th><th>Profit</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {data.map((sale) => (
                    <tr key={sale.id}>
                      <td className="mono"><strong>{sale.invoice_no}</strong></td>
                      <td>{formatDateTime(sale.sale_date)}</td>
                      <td>{sale.customer_name || <span className="muted">Walk-in</span>}</td>
                      <td>{sale.cashier_name || sale.cashier || '—'}</td>
                      <td>{sale.payment_methods || '—'}</td>
                      <td><strong>{formatMoney(sale.total)}</strong></td>
                      <td className="text-emerald">{formatMoney(sale.profit)}</td>
                      <td>
                        {sale.is_credit ? (
                          <span className={`badge ${sale.payment_status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                            Credit · {formatMoney(sale.credit_balance || 0)} due
                          </span>
                        ) : <StatusBadge status={sale.status} />}
                      </td>
                      <td className="text-right">
                        <div className="row-actions">
                          {sale.is_credit && sale.payment_status !== 'PAID' && (
                            <button className="btn btn-sm btn-primary" onClick={() => openCreditPayment(sale)}>Pay credit</button>
                          )}
                          <button className="btn btn-icon" title="View details" onClick={() => openDetail(sale)}><Eye size={16} /></button>
                          <button className="btn btn-icon" title="Print receipt" onClick={() => setReceiptId(sale.id)}><Printer size={16} /></button>
                          {has('sales.void') && sale.status === 'COMPLETED' && (
                            <button className="btn btn-icon danger-icon" title="Void sale" onClick={() => setAction({ type: 'void', sale })}><XCircle size={16} /></button>
                          )}
                          {has('sales.refund') && sale.status === 'COMPLETED' && (
                            <button className="btn btn-icon" title="Refund sale" onClick={() => setAction({ type: 'refund', sale })}><RotateCcw size={16} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...pagination} limit={15} onChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Sale ${detail?.invoice_no || ''}`}
        subtitle={detail ? formatDateTime(detail.sale_date) : ''}
        size="lg"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setDetail(null)}>Close</button>
            <button className="btn btn-secondary" onClick={() => setReceiptId(detail?.id)}><Printer size={16} /> Print receipt</button>
            {detail?.status === 'COMPLETED' && has('sales.void') && <button className="btn btn-danger" onClick={() => setAction({ type: 'void', sale: detail })}><XCircle size={16} /> Void</button>}
            {detail?.status === 'COMPLETED' && has('sales.refund') && <button className="btn btn-secondary" onClick={() => setAction({ type: 'refund', sale: detail })}><RotateCcw size={16} /> Refund</button>}
          </>
        }
      >
        {detailLoading ? <div className="panel-loading"><Spinner label="Loading sale…" /></div> : detail && (
          <>
            <div className="detail-grid">
              <div><span>Status</span><StatusBadge status={detail.status} /></div>
              <div><span>Cashier</span><strong>{detail.cashier_name || detail.cashier}</strong></div>
              <div><span>Customer</span><strong>{detail.customer_name || 'Walk-in'}</strong></div>
              <div><span>Payments</span><strong>{detail.payment_methods || '—'}</strong></div>
              {detail.notes && <div className="field-full"><span>Notes</span><p className="muted">{detail.notes}</p></div>}
            </div>
            <h3 className="section-title">Items</h3>
            <div className="table-wrap">
              <table className="compact-table">
                <thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Discount</th><th>Line total</th></tr></thead>
                <tbody>
                  {(detail.items || []).map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.product_name}</strong><small className="block muted mono">{item.sku}</small></td>
                      <td>{item.quantity}</td>
                      <td>{formatMoney(item.unit_price)}</td>
                      <td>{formatMoney(item.discount)}</td>
                      <td>{formatMoney(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3 className="section-title">Payments</h3>
            <div className="table-wrap">
              <table className="compact-table">
                <thead><tr><th>Method</th><th>Amount</th><th>Reference</th></tr></thead>
                <tbody>
                  {(detail.payments || []).map((payment) => (
                    <tr key={payment.id}><td>{payment.method}</td><td>{formatMoney(payment.amount)}</td><td className="mono">{payment.reference || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cart-totals detail-totals">
              <div><span>Subtotal</span><strong>{formatMoney(detail.subtotal)}</strong></div>
              <div><span>Discount</span><strong>-{formatMoney(detail.discount)}</strong></div>
              <div><span>Tax</span><strong>{formatMoney(detail.tax)}</strong></div>
              <div><span>Tendered</span><strong>{formatMoney(detail.amount_tendered)}</strong></div>
              <div><span>Change</span><strong>{formatMoney(detail.change)}</strong></div>
              <div className="cart-total-row"><span>Total</span><strong>{formatMoney(detail.total)}</strong></div>
              {detail.is_credit && (
                <>
                  <div><span>Credit paid so far</span><strong>{formatMoney(detail.amount_paid || 0)}</strong></div>
                  <div className="cart-total-row"><span>Balance due</span><strong className="text-danger">{formatMoney(detail.credit_balance || 0)}</strong></div>
                </>
              )}
              <div><span><Banknote size={14} /> Profit</span><strong className="text-emerald">{formatMoney(detail.profit)}</strong></div>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(action)}
        title={action?.type === 'void' ? 'Void this sale?' : 'Refund this sale?'}
        message={`${action?.sale?.invoice_no || ''} — stock will be restored and the sale marked ${action?.type === 'void' ? 'VOIDED' : 'REFUNDED'}. This cannot be undone.`}
        confirmLabel={action?.type === 'void' ? 'Void sale' : 'Issue refund'}
        danger={action?.type === 'void'}
        requireReason
        reasonLabel="Reason"
        onCancel={() => setAction(null)}
        onConfirm={performAction}
      />

      <Modal
        open={Boolean(creditTarget)}
        onClose={() => setCreditTarget(null)}
        title="Record credit payment"
        subtitle={`${creditTarget?.invoice_no || ''} · Balance due ${formatMoney(creditTarget?.credit_balance || 0)}`}
        size="md"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setCreditTarget(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={creditSaving} onClick={submitCreditPayment}>{creditSaving ? 'Saving…' : 'Record payment'}</button>
          </>
        }
      >
        <div className="form-grid">
          <label className="field"><span>Amount (KSh) *</span><input type="number" min="0.01" step="0.01" value={creditForm.amount} onChange={(e) => setCreditForm(f => ({ ...f, amount: e.target.value }))} /></label>
          <label className="field"><span>Method</span>
            <select value={creditForm.method} onChange={(e) => setCreditForm(f => ({ ...f, method: e.target.value }))}>
              <option value="CASH">Cash</option><option value="MPESA">M-Pesa</option><option value="BANK">Bank</option><option value="OTHER">Other</option>
            </select>
          </label>
          <label className="field field-full"><span>M-Pesa reference</span><input value={creditForm.reference} onChange={(e) => setCreditForm(f => ({ ...f, reference: e.target.value }))} placeholder="Required for M-Pesa" /></label>
        </div>
      </Modal>

      {receiptId && <SaleReceipt saleId={receiptId} onClose={() => setReceiptId(null)} autoPrint />}
    </div>
  );
}
