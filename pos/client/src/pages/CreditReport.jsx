import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { CreditCard, Download, Wallet } from 'lucide-react';
import { api, formatDateTime, formatMoney } from '../api';
import { useBranch } from '../context/BranchContext';
import { useToast } from '../components/Toast';
import DateRangePicker, { rangeForPreset } from '../components/DateRangePicker';
import EmptyState from '../components/EmptyState';
import KpiCard from '../components/KpiCard';
import Spinner from '../components/Spinner';

export default function CreditReport() {
  const toast = useToast();
  const { branchId } = useBranch();
  const [range, setRange] = useState(() => rangeForPreset('30d'));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const branchParam = typeof branchId === 'number' ? branchId : undefined;

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    api.get('/reports/credits', {
      from: range.from, to: range.to, from_time: range.from_time, to_time: range.to_time,
      branch_id: branchParam
    })
      .then(res => { if (active) setReport(res); })
      .catch(err => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range, branchParam, toast]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    if (!report?.users?.length) return;
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['User','Username','Credit sales','Credit total','Collected','Outstanding','Settled sales','Open sales'].join(','),
      ...report.users.map(u => [u.full_name, u.username, u.credit_sales, u.credit_total, u.collected, u.outstanding, u.settled_sales, u.open_sales].map(cell).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `credit-report-${dayjs().format('YYYYMMDD')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="page"><div className="card panel-loading"><Spinner label="Building credit report…" /></div></div>;

  const totals = report?.totals || {};
  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Credit report</h1><p className="muted">Cumulative credit offered by each user, amounts collected and outstanding balances.</p></div>
        <button className="btn btn-secondary" disabled={!report?.users?.length} onClick={exportCsv}><Download size={17} /> Export CSV</button>
      </div>

      <div className="card"><div className="filters-bar"><DateRangePicker value={range} onChange={setRange} /></div></div>
      {!report?.users?.length ? (
        <div className="card"><EmptyState icon={CreditCard} title="No credit sales in this period" description="When a sale is marked as credit, it appears here by the user who offered it." /></div>
      ) : (
        <>
          <div className="kpi-grid">
            <KpiCard label="Total credit offered" value={formatMoney(totals.credit_total)} sublabel={`${totals.credit_sales} credit sales`} icon={CreditCard} />
            <KpiCard label="Collected" value={formatMoney(totals.collected)} sublabel="Payments received" icon={Wallet} tone="emerald" />
            <KpiCard label="Outstanding" value={formatMoney(totals.outstanding)} sublabel="Still to be paid" icon={CreditCard} />
          </div>

          <div className="card">
            <div className="card-header"><div><h2>By user who offered credit</h2><p className="muted">Cumulative totals for {report.period.from} – {report.period.to}</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>User</th><th>Credit sales</th><th>Credit offered</th><th>Collected</th><th>Outstanding</th><th>Settled</th><th>Open</th></tr></thead>
                <tbody>
                  {report.users.map(u => (
                    <tr key={u.user_id}>
                      <td><strong>{u.full_name}</strong><small className="block muted">{u.username}</small></td>
                      <td>{u.credit_sales}</td>
                      <td><strong>{formatMoney(u.credit_total)}</strong></td>
                      <td className="text-emerald">{formatMoney(u.collected)}</td>
                      <td className="text-danger"><strong>{formatMoney(u.outstanding)}</strong></td>
                      <td>{u.settled_sales}</td>
                      <td>{u.open_sales}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div><h2>Credit sales</h2><p className="muted">Each credit sale and how it can be paid</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Offered by</th><th>Note</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
                <tbody>
                  {report.sales.map(s => (
                    <tr key={s.id}>
                      <td className="mono"><strong>{s.invoice_no}</strong></td>
                      <td>{formatDateTime(s.sale_date)}</td>
                      <td>{s.customer_name || 'Walk-in'}{s.customer_phone ? ` · ${s.customer_phone}` : ''}</td>
                      <td>{s.offered_by}</td>
                      <td>{s.credit_note || '—'}</td>
                      <td>{formatMoney(s.total)}</td>
                      <td className="text-emerald">{formatMoney(s.amount_paid || 0)}</td>
                      <td className="text-danger"><strong>{formatMoney(s.credit_balance || 0)}</strong></td>
                      <td><span className={`badge ${s.payment_status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>{s.payment_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div><h2>Credit repayments</h2><p className="muted">How outstanding credit was paid (Cash, M-Pesa, Bank, Other)</p></div></div>
            <div className="table-wrap">
              <table className="compact-table">
                <thead><tr><th>Date &amp; time</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Reference</th><th>Recorded by</th></tr></thead>
                <tbody>
                  {report.payments.length ? report.payments.map(p => (
                    <tr key={p.id}>
                      <td>{formatDateTime(p.created_at)}</td>
                      <td className="mono">{p.invoice_no}</td>
                      <td><strong>{formatMoney(p.amount)}</strong></td>
                      <td>{p.method}</td>
                      <td className="mono">{p.reference || '—'}</td>
                      <td>{p.recorded_by || '—'}</td>
                    </tr>
                  )) : <tr><td colSpan={6} className="muted">No repayments recorded yet</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
