import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, BarChart3, Building2, Download, ReceiptText } from 'lucide-react';
import { api, formatCompactMoney, formatMoney } from '../api';
import DateRangePicker, { rangeForPreset } from '../components/DateRangePicker';
import EmptyState from '../components/EmptyState';
import KpiCard from '../components/KpiCard';
import Spinner from '../components/Spinner';

function exportCsv(filename, rows) {
  if (!rows?.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = `\uFEFF${[headers.join(','), ...rows.map(row => headers.map(key => escape(row[key])).join(','))].join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function Growth({ value }) {
  const number = Number(value) || 0;
  const positive = number >= 0;
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`growth-chip ${positive ? 'growth-up' : 'growth-down'}`}>
      <Icon size={14} /> {Math.abs(number).toFixed(1)}%
    </span>
  );
}

export default function BranchComparison() {
  const [range, setRange] = useState(() => rangeForPreset('30d'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/reports/branch-comparison', { from: range.from, to: range.to, from_time: range.from_time, to_time: range.to_time })
      .then((res) => { if (active) setData(res); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range.from, range.to]);

  const branches = data?.branches || [];
  const totals = data?.totals || {};
  const chartData = branches.map(branch => ({
    name: branch.name.length > 18 ? `${branch.name.slice(0, 17)}…` : branch.name,
    revenue: branch.revenue,
    profit: branch.profit
  }));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Branch comparison</h1>
          <p className="muted">Compare every location side by side for the selected period.</p>
        </div>
        <button
          className="btn btn-secondary"
          disabled={!branches.length}
          onClick={() => exportCsv(`branch-comparison-${dayjs().format('YYYYMMDD')}.csv`, branches.map(branch => ({
            Branch: branch.name,
            Code: branch.code || '',
            Revenue: branch.revenue,
            'Revenue share %': branch.sharePercent,
            Transactions: branch.transactions,
            'Average basket': branch.avgBasket,
            Profit: branch.profit,
            'Margin %': branch.marginPercent,
            Cash: branch.cash,
            'M-Pesa': branch.mpesa,
            'Top product': branch.topProduct,
            'Growth %': branch.growthPercent
          })))}
        >
          <Download size={17} /> Export CSV
        </button>
      </div>

      <div className="card">
        <div className="filters-bar"><DateRangePicker value={range} onChange={setRange} /></div>
      </div>

      {loading ? (
        <div className="card panel-loading"><Spinner label="Building comparison…" /></div>
      ) : error ? (
        <div className="card"><EmptyState title="Report unavailable" description={error} /></div>
      ) : branches.length === 0 ? (
        <div className="card"><EmptyState icon={Building2} title="No branches to compare" description="Add branches from the Branches page first." /></div>
      ) : (
        <>
          <div className="kpi-grid">
            <KpiCard label="Combined revenue" value={formatMoney(totals.revenue)} sublabel="All selected branches" icon={BarChart3} />
            <KpiCard label="Transactions" value={totals.transactions} sublabel="Completed sales" icon={ReceiptText} />
            <KpiCard label="Combined profit" value={formatMoney(totals.profit)} sublabel={`${totals.marginPercent || 0}% margin`} icon={BarChart3} tone="emerald" />
            <KpiCard label="Average basket" value={formatMoney(totals.avgBasket)} sublabel="Per transaction" icon={ReceiptText} />
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>Revenue and profit by branch</h2><p className="muted">{data.period.from} – {data.period.to}</p></div>
            </div>
            <div className="chart-container chart-container-wide">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={formatCompactMoney} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => formatMoney(value)} />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit" name="Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>Detailed comparison</h2><p className="muted">Combined totals are shown in the final row</p></div>
            </div>
            <div className="table-wrap">
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Branch</th><th>Revenue</th><th>Share</th><th>Transactions</th>
                    <th>Avg basket</th><th>Profit</th><th>Margin</th><th>Cash</th><th>M-Pesa</th><th>Top product</th><th>Growth</th>
                  </tr>
                </thead>
                <tbody>
                  {branches.map(branch => (
                    <tr key={branch.id}>
                      <td>
                        <strong>{branch.name}</strong>
                        {branch.isMain && <span className="badge badge-info inline-badge">Main</span>}
                        <small className="block muted">{branch.code || `Branch ${branch.id}`}</small>
                      </td>
                      <td><strong>{formatMoney(branch.revenue)}</strong></td>
                      <td>
                        <div className="share-cell">
                          <span>{branch.sharePercent}%</span>
                          <div className="share-bar"><div style={{ width: `${Math.min(100, branch.sharePercent)}%` }} /></div>
                        </div>
                      </td>
                      <td>{branch.transactions}</td>
                      <td>{formatMoney(branch.avgBasket)}</td>
                      <td className="text-emerald">{formatMoney(branch.profit)}</td>
                      <td>{branch.marginPercent}%</td>
                      <td>{formatMoney(branch.cash)}</td>
                      <td>{formatMoney(branch.mpesa)}</td>
                      <td>{branch.topProduct}<small className="block muted">{branch.topProductQuantity} sold</small></td>
                      <td><Growth value={branch.growthPercent} /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td><strong>Combined</strong></td>
                    <td><strong>{formatMoney(totals.revenue)}</strong></td>
                    <td>100%</td>
                    <td><strong>{totals.transactions}</strong></td>
                    <td>{formatMoney(totals.avgBasket)}</td>
                    <td><strong>{formatMoney(totals.profit)}</strong></td>
                    <td>{totals.marginPercent}%</td>
                    <td>{formatMoney(totals.cash)}</td>
                    <td>{formatMoney(totals.mpesa)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
