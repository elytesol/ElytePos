import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  AlertTriangle,
  Banknote,
  ReceiptText,
  ShoppingBasket,
  TrendingUp,
  Wallet
} from 'lucide-react';
import { api, formatCompactMoney, formatDate, formatMoney } from '../api';
import { useBranch } from '../context/BranchContext';
import DateRangePicker from '../components/DateRangePicker';
import EmptyState from '../components/EmptyState';
import KpiCard from '../components/KpiCard';
import Spinner from '../components/Spinner';

const PIE_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

export default function Dashboard() {
  const { branchId, selectedBranchName } = useBranch();
  const branchFilter = typeof branchId === 'number' ? branchId : undefined;
  const [range, setRange] = useState(() => ({
    from: dayjs().subtract(29, 'day').format('YYYY-MM-DD'),
    to: dayjs().format('YYYY-MM-DD'),
    preset: '30d'
  }));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/reports/dashboard', { from: range.from, to: range.to, from_time: range.from_time, to_time: range.to_time, branch_id: branchFilter })
      .then((res) => {
        if (!active) return;
        setData(res.data || null);
        setError('');
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range.from, range.to, branchFilter]);

  const summary = data?.summary || {};
  const branchRows = Array.isArray(data?.branches) ? data.branches : [];
  const daily = (data?.dailyCollections || []).map((row) => ({ ...row, label: dayjs(row.date).format('DD MMM') }));
  const hourly = (data?.hourlySales || []).map((row) => ({ ...row, label: `${row.hour}:00` }));
  const payments = data?.paymentMethods || [];
  const fastMovers = data?.fastMovers || [];
  const lowStock = data?.lowStock || [];

  const hasDaily = daily.some((row) => Number(row.revenue) > 0 || Number(row.cash) > 0 || Number(row.mpesa) > 0);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Your business at a glance · {selectedBranchName} · {formatDate(range.from)} – {formatDate(range.to)}</p>
        </div>
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      {loading && <div className="panel-loading"><Spinner label="Loading dashboard…" /></div>}

      {!loading && error && (
        <div className="card">
          <EmptyState
            icon={AlertTriangle}
            title="Could not load the dashboard"
            description={error}
          />
        </div>
      )}

      {!loading && !error && data && (
        <>
          <div className="kpi-grid">
            <KpiCard label="Revenue" value={formatMoney(summary.revenue)} hint="in selected period" icon={Wallet} tone="emerald" />
            <KpiCard label="Transactions" value={summary.transactions || 0} hint="completed sales" icon={ReceiptText} />
            <KpiCard label="Average basket" value={formatMoney(summary.avgBasket)} hint="per transaction" icon={ShoppingBasket} />
            <KpiCard label="Profit" value={formatMoney(summary.profit)} hint="estimated margin" icon={TrendingUp} tone="emerald" />
            <KpiCard label="Low stock" value={summary.lowStockCount || 0} hint="products need restocking" icon={AlertTriangle} tone="amber" />
            <KpiCard label="Revenue change" value={`${Number(summary.revenueChangePercent || 0).toFixed(1)}%`} trend={summary.revenueChangePercent} hint="vs previous period" icon={Banknote} />
          </div>

          <div className="chart-grid">
            <div className="card chart-card">
              <div className="card-header">
                <div><h2>Daily collections</h2><p className="muted">Revenue by payment channel</p></div>
              </div>
              {hasDaily ? (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tickFormatter={(value) => formatCompactMoney(value)} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={68} />
                      <Tooltip formatter={(value, name) => [formatMoney(value), name]} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#0f172a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="cash" name="Cash" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="mpesa" name="M-Pesa" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyState compact title="No collections in this period" />}
            </div>

            <div className="card chart-card">
              <div className="card-header">
                <div><h2>Payment methods</h2><p className="muted">Share of collected value</p></div>
              </div>
              {payments.length > 0 ? (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={payments} dataKey="amount" nameKey="method" innerRadius={55} outerRadius={88} paddingAngle={3}>
                        {payments.map((entry, index) => <Cell key={`${entry.method}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(value) => formatMoney(value)} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyState compact title="No payments in this period" />}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>Hourly sales</h2><p className="muted">When your customers buy</p></div>
            </div>
            {hourly.length > 0 ? (
              <div className="chart-container chart-container-wide">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={hourly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="left" tickFormatter={(value) => formatCompactMoney(value)} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={68} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={40} />
                    <Tooltip formatter={(value, name) => [name === 'Revenue' ? formatMoney(value) : `${value} sales`, name]} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="transactions" name="Transactions" stroke="#0f172a" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState compact title="No hourly activity in this period" />}
          </div>

          <div className="two-column-grid">
            <div className="card">
              <div className="card-header"><div><h2>Fast movers</h2><p className="muted">Most sold products</p></div></div>
              {fastMovers.length > 0 ? (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Product</th><th>Qty</th><th>Revenue</th><th>Profit</th></tr></thead>
                    <tbody>
                      {fastMovers.slice(0, 8).map((row) => (
                        <tr key={row.product_id}>
                          <td><strong>{row.product_name}</strong></td>
                          <td>{row.quantity}</td>
                          <td>{formatMoney(row.revenue)}</td>
                          <td className="text-emerald">{formatMoney(row.profit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState compact title="No sales recorded yet" />}
            </div>

            <div className="card">
              <div className="card-header"><div><h2>Low stock alerts</h2><p className="muted">Restock these soon</p></div></div>
              {lowStock.length > 0 ? (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Product</th><th>In stock</th><th>Reorder at</th><th>Status</th></tr></thead>
                    <tbody>
                      {lowStock.map((row, index) => (
                        <tr key={`${row.name}-${index}`}>
                          <td><strong>{row.name}</strong></td>
                          <td>{row.stock_quantity} {row.unit}</td>
                          <td>{row.reorder_level}</td>
                          <td><span className="badge badge-warning">{row.stock_quantity <= 0 ? 'Out' : 'Low'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState compact icon={AlertTriangle} title="All stock levels are healthy" />}
            </div>
          </div>

          {branchRows.length > 1 && (
            <div className="card">
              <div className="card-header">
                <div><h2>Branch performance</h2><p className="muted">How each location performed in the selected period</p></div>
              </div>
              <div className="table-wrap">
                <table className="branch-performance-table">
                  <thead><tr><th>Branch</th><th>Transactions</th><th>Revenue</th><th>Profit</th><th>Average basket</th></tr></thead>
                  <tbody>
                    {branchRows.map((branch) => (
                      <tr key={branch.id}>
                        <td><strong>{branch.name}</strong>{branch.code && <small className="block muted mono">{branch.code}</small>}</td>
                        <td>{branch.transactions}</td>
                        <td>{formatMoney(branch.revenue)}</td>
                        <td className="text-emerald">{formatMoney(branch.profit)}</td>
                        <td>{formatMoney(branch.avgBasket)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
