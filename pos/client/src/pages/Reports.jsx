import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { BarChart3, Building2, Download, PieChart as PieIcon, ReceiptText, ShoppingBag, UsersRound, Wallet, Boxes } from 'lucide-react';
import { api, formatCompactMoney, formatMoney } from '../api';
import { useBranch } from '../context/BranchContext';
import DateRangePicker from '../components/DateRangePicker';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import KpiCard from '../components/KpiCard';

const TABS = [
  { key: 'daily', label: 'Daily Collections', icon: BarChart3, endpoint: '/reports/daily-collections' },
  { key: 'fast', label: 'Fast Movers', icon: ShoppingBag, endpoint: '/reports/fast-movers' },
  { key: 'category', label: 'Sales by Category', icon: PieIcon, endpoint: '/reports/sales-by-category' },
  { key: 'cashiers', label: 'Cashier Performance', icon: UsersRound, endpoint: '/reports/cashier-performance' },
  { key: 'payments', label: 'Payment Methods', icon: Wallet, endpoint: '/reports/payment-methods' },
  { key: 'valuation', label: 'Stock Valuation', icon: Boxes, endpoint: '/reports/stock-valuation' }
];

const BRANCH_TAB = { key: 'branches', label: 'Branch Performance', icon: Building2, endpoint: '/reports/branch-performance' };

const PIE_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

function exportCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = `\uFEFF${[headers.join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function ChartCard({ title, children }) {
  return (
    <div className="card">
      <div className="card-header"><div><h2>{title}</h2></div></div>
      <div className="chart-container chart-container-wide">{children}</div>
    </div>
  );
}

export default function Reports() {
  const { branchId, canViewAll } = useBranch();
  const branchFilter = typeof branchId === 'number' ? branchId : undefined;
  const tabs = canViewAll ? [...TABS, BRANCH_TAB] : TABS;
  const [tab, setTab] = useState('daily');
  const [range, setRange] = useState(() => ({
    from: dayjs().subtract(29, 'day').format('YYYY-MM-DD'),
    to: dayjs().format('YYYY-MM-DD'),
    preset: '30d'
  }));
  const [data, setData] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const current = tabs.find((item) => item.key === tab) || tabs[0];

  useEffect(() => {
    if (!tabs.some((item) => item.key === tab)) setTab('daily');
  }, [tabs, tab]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = tab === 'valuation'
      ? { branch_id: branchFilter }
      : { from: range.from, to: range.to, from_time: range.from_time, to_time: range.to_time, branch_id: branchFilter };
    api.get(current.endpoint, params)
      .then((res) => {
        if (!active) return;
        setData(Array.isArray(res.data) ? res.data : (res.data ? [res.data] : []));
        setTotals(res.totals || null);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tab, range.from, range.to, current.endpoint, branchFilter]);

  const renderContent = () => {
    if (loading) return <div className="card panel-loading"><Spinner label="Building report…" /></div>;
    if (error) return <div className="card"><EmptyState title="Report unavailable" description={error} /></div>;
    if (data.length === 0) return <div className="card"><EmptyState icon={ReceiptText} title="No data in this period" /></div>;

    if (tab === 'branches') {
      return (
        <div className="card">
          <div className="card-header">
            <div><h2>Branch performance</h2><p className="muted">Revenue and profit by location in the selected period</p></div>
          </div>
          <div className="table-wrap">
            <table className="branch-performance-table">
              <thead><tr><th>Branch</th><th>Code</th><th>Transactions</th><th>Revenue</th><th>Profit</th><th>Avg basket</th></tr></thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.name}</strong></td>
                    <td className="mono">{row.code || '—'}</td>
                    <td>{row.transactions}</td>
                    <td>{formatMoney(row.revenue)}</td>
                    <td className="text-emerald">{formatMoney(row.profit)}</td>
                    <td>{formatMoney(row.avgBasket)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (tab === 'valuation') {
      const v = data[0];
      return (
        <div className="kpi-grid valuation-grid">
          <KpiCard label="Products" value={v.products} icon={Boxes} />
          <KpiCard label="Units in stock" value={v.units} icon={ShoppingBag} />
          <KpiCard label="Cost value" value={formatMoney(v.costValue)} icon={Wallet} />
          <KpiCard label="Retail value" value={formatMoney(v.retailValue)} icon={BarChart3} />
          <KpiCard label="Potential profit" value={formatMoney(v.potentialProfit)} icon={PieIcon} tone="emerald" />
        </div>
      );
    }

    if (tab === 'daily') {
      const rows = data.map((row) => ({ ...row, label: dayjs(row.date).format('DD MMM') }));
      return (
        <>
          <ChartCard title="Collections by day">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(value) => formatCompactMoney(value)} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={68} />
                <Tooltip formatter={(value, name) => [formatMoney(value), name]} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="cash" name="Cash" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mpesa" name="M-Pesa" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="other" name="Other" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <div className="card">
            <div className="card-header"><div><h2>Daily collections</h2><p className="muted">{totals ? `${formatMoney(totals.revenue)} collected across ${totals.transactions} sales` : 'Per-day breakdown'}</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Transactions</th><th>Revenue</th><th>Cash</th><th>M-Pesa</th><th>Other</th><th>Profit</th></tr></thead>
                <tbody>
                  {data.map((row) => (
                    <tr key={row.date}>
                      <td><strong>{dayjs(row.date).format('DD MMM YYYY')}</strong></td>
                      <td>{row.transactions}</td><td>{formatMoney(row.revenue)}</td><td>{formatMoney(row.cash)}</td>
                      <td>{formatMoney(row.mpesa)}</td><td>{formatMoney(row.other)}</td>
                      <td className="text-emerald">{formatMoney(row.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      );
    }

    if (tab === 'fast' || tab === 'cashiers') {
      const isFast = tab === 'fast';
      const nameKey = isFast ? 'product_name' : 'full_name';
      const chartData = data.slice(0, 10).map((row) => ({ ...row, shortName: String(row[nameKey] || '').slice(0, 18) }));
      return (
        <>
          <ChartCard title={isFast ? 'Top products by revenue' : 'Revenue by cashier'}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={70} />
                <YAxis tickFormatter={(value) => formatCompactMoney(value)} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={68} />
                <Tooltip formatter={(value) => formatMoney(value)} />
                <Bar dataKey="revenue" name="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <div className="card">
            <div className="card-header"><div><h2>{current.label}</h2></div></div>
            <div className="table-wrap">
              <table>
                <thead>
                  {isFast
                    ? <tr><th>Product</th><th>Quantity</th><th>Revenue</th><th>Profit</th><th>Transactions</th></tr>
                    : <tr><th>Cashier</th><th>Username</th><th>Transactions</th><th>Revenue</th><th>Profit</th><th>Avg basket</th></tr>}
                </thead>
                <tbody>
                  {data.map((row, index) => (
                    isFast ? (
                      <tr key={`${row.product_id}-${index}`}><td><strong>{row.product_name}</strong></td><td>{row.quantity}</td><td>{formatMoney(row.revenue)}</td><td className="text-emerald">{formatMoney(row.profit)}</td><td>{row.transactions}</td></tr>
                    ) : (
                      <tr key={row.id}><td><strong>{row.full_name}</strong></td><td className="mono">{row.username}</td><td>{row.transactions}</td><td>{formatMoney(row.revenue)}</td><td className="text-emerald">{formatMoney(row.profit)}</td><td>{formatMoney(row.avgBasket)}</td></tr>
                    )
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      );
    }

    // Category and payment methods: pie + table.
    const nameKey = tab === 'category' ? 'name' : 'method';
    return (
      <>
        <ChartCard title={`${current.label} breakdown`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey={tab === 'category' ? 'revenue' : 'amount'} nameKey={nameKey} innerRadius={60} outerRadius={95} paddingAngle={3}>
                {data.map((entry, index) => <Cell key={`${entry[nameKey]}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(value) => formatMoney(value)} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
        <div className="card">
          <div className="card-header"><div><h2>{current.label}</h2></div></div>
          <div className="table-wrap">
            <table>
              <thead>
                {tab === 'category'
                  ? <tr><th>Category</th><th>Units sold</th><th>Revenue</th></tr>
                  : <tr><th>Method</th><th>Payments</th><th>Amount</th></tr>}
              </thead>
              <tbody>
                {data.map((row, index) => (
                  tab === 'category'
                    ? <tr key={`${row.name}-${index}`}><td><strong>{row.name}</strong></td><td>{row.quantity}</td><td>{formatMoney(row.revenue)}</td></tr>
                    : <tr key={row.method}><td><strong>{row.method}</strong></td><td>{row.count}</td><td>{formatMoney(row.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Reports</h1><p className="muted">Understand what sells, when, and who sells it.</p></div>
        <div className="header-actions">
          {tab !== 'valuation' && <DateRangePicker value={range} onChange={setRange} />}
          <button className="btn btn-secondary" onClick={() => exportCsv(`elytepos-${tab}.csv`, data)} disabled={data.length === 0}>
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div className="tabs">
        {tabs.map((item) => {
          const Icon = item.icon;
          return <button key={item.key} className={`tab ${tab === item.key ? 'tab-active' : ''}`} onClick={() => setTab(item.key)}><Icon size={16} /> {item.label}</button>;
        })}
      </div>

      {renderContent()}
    </div>
  );
}
