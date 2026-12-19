import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock3,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';
import api from '../api';
import { formatDate, formatKES, shortId } from '../constants';
import { Brand } from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useSiteAuth } from '../context/SiteAuthContext';

function StatCard({ icon: Icon, label, value, tone = 'default' }) {
  return (
    <div className={`admin-stat admin-stat-${tone}`}>
      <span className="admin-stat-icon"><Icon size={20} /></span>
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
      </div>
    </div>
  );
}

function LoadingRows({ columns = 5 }) {
  return (
    <div className="table-loading">
      {Array.from({ length: 4 }).map((_, row) => (
        <div key={row} className="loading-row">
          {Array.from({ length: columns }).map((__, col) => (
            <span key={col} className="skeleton" style={{ width: `${55 + ((row + col) % 4) * 12}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard() {
  const { client, logout } = useSiteAuth();
  const toast = useToast();

  const [overview, setOverview] = useState({});
  const [orders, setOrders] = useState([]);
  const [clients, setClients] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [reminders, setReminders] = useState(null);
  const [runningReminders, setRunningReminders] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.allSettled([
      api.get('/admin/overview'),
      api.get('/admin/orders'),
      api.get('/admin/clients'),
      api.get('/admin/licenses'),
    ]).then((results) => {
      if (!active) return;
      const [overviewResult, ordersResult, clientsResult, licensesResult] = results;
      if (overviewResult.status === 'fulfilled') {
        setOverview(overviewResult.value?.stats || overviewResult.value?.data?.stats || {});
      }
      if (ordersResult.status === 'fulfilled') setOrders(ordersResult.value?.data || []);
      if (clientsResult.status === 'fulfilled') setClients(clientsResult.value?.data || []);
      if (licensesResult.status === 'fulfilled') setLicenses(licensesResult.value?.data || []);
      if (results.every((result) => result.status === 'rejected')) {
        setError('Could not load admin data. Check the API connection and try again.');
      }
      setLoading(false);
    });

    api
      .get('/admin/events')
      .then((response) => {
        if (active) setActivity(response?.data || response?.events || []);
      })
      .catch(() => {
        /* Audit events are optional; recent orders are used as a fallback. */
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const refresh = () => setRefreshKey((value) => value + 1);

  const toggleLicense = async (license, action) => {
    setBusyId(`${license.id}-${action}`);
    try {
      const response = await api.post(`/admin/licenses/${license.id}/${action}`);
      toast.success(response?.message || `Licence ${action === 'suspend' ? 'suspended' : 'reinstated'}.`);
      refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId('');
    }
  };

  const runReminders = async () => {
    setRunningReminders(true);
    try {
      const response = await api.post('/admin/reminders/run');
      const result = {
        sent: response?.sent ?? response?.data?.sent ?? 0,
        failed: response?.failed ?? response?.data?.failed ?? 0,
        message: response?.message || response?.data?.message || 'Reminder run complete.',
      };
      setReminders(result);
      toast.success(`${result.message} ${result.sent} sent, ${result.failed} failed.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunningReminders(false);
    }
  };

  const fallbackActivity = orders.slice(0, 6).map((order) => ({
    id: order.id,
    title: `${order.plan_name || order.plan_id || 'Order'} · ${formatKES(order.amount)}`,
    detail: `${order.business_type || 'Order'} · ${order.platform || '—'} · ${shortId(order.id)}`,
    at: order.created_at || order.paid_at,
    status: order.status,
  }));
  const activityItems = activity.length ? activity : fallbackActivity;

  return (
    <div className="dash-page admin-page">
      <header className="dash-header admin-header">
        <div className="container dash-header-inner">
          <Brand />
          <div className="dash-header-right">
            <span className="dash-role admin-role"><ShieldCheck size={14} /> Administrator</span>
            <span className="dash-user"><UserRound size={15} /> {client?.name || 'Admin'}</span>
            <Link to="/dashboard" className="btn btn-ghost btn-sm"><LayoutDashboard size={15} /> Client view</Link>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                logout();
                toast.info('You have been logged out.');
              }}
            >
              <LogOut size={15} /> Log out
            </button>
          </div>
        </div>
      </header>

      <div className="container dash-content">
        <div className="dash-welcome">
          <div>
            <span className="eyebrow">Admin control centre</span>
            <h1>Operations overview</h1>
            <p>Clients, orders, licences and reminder campaigns at a glance.</p>
          </div>
          <div className="admin-header-actions">
            <button className="btn btn-outline btn-sm" onClick={refresh}><RefreshCw size={15} /> Refresh</button>
            <button className="btn btn-primary btn-sm" onClick={runReminders} disabled={runningReminders}>
              {runningReminders ? <Loader2 className="spin" size={15} /> : <BellRing size={15} />} Run reminders
            </button>
          </div>
        </div>

        {reminders && (
          <div className="reminder-banner">
            <BellRing size={18} />
            <span><strong>{reminders.message}</strong> — {reminders.sent} sent, {reminders.failed} failed.</span>
            <button onClick={() => setReminders(null)} aria-label="Dismiss">×</button>
          </div>
        )}

        {error && (
          <div className="admin-error">
            <AlertCircle size={20} />
            <span>{error}</span>
            <button className="btn btn-primary btn-sm" onClick={refresh}>Retry</button>
          </div>
        )}

        <div className="admin-stat-grid">
          <StatCard icon={Users} label="Clients" value={loading ? '—' : overview.clients ?? 0} />
          <StatCard icon={CreditCard} label="Total orders" value={loading ? '—' : overview.orders ?? 0} />
          <StatCard icon={CheckCircle2} label="Paid orders" value={loading ? '—' : overview.paid_orders ?? 0} tone="success" />
          <StatCard icon={CreditCard} label="Revenue" value={loading ? '—' : formatKES(overview.revenue || 0)} tone="emerald" />
          <StatCard icon={KeyRound} label="Active licences" value={loading ? '—' : overview.active_licenses ?? 0} />
          <StatCard icon={XCircle} label="Suspended licences" value={loading ? '—' : overview.suspended_licenses ?? 0} tone="danger" />
        </div>

        {/* ORDERS */}
        <section className="panel admin-panel">
          <div className="panel-head"><div><h2>Orders</h2><p>All checkout orders and their payment status.</p></div></div>
          {loading ? <LoadingRows columns={7} /> : orders.length === 0 ? (
            <div className="panel-empty">No orders have been placed yet.</div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Order ID</th><th>Client</th><th>Plan</th><th>Business</th><th>Platform</th><th>Amount</th><th>Status</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td><code className="muted-code" title={order.id}>{shortId(order.id)}</code></td>
                      <td>{order.client_name || order.name || order.email || '—'}</td>
                      <td><strong>{order.plan_name || order.plan_id || '—'}</strong></td>
                      <td>{order.business_type || '—'}</td>
                      <td className="capitalize">{order.platform || '—'}</td>
                      <td><strong>{formatKES(order.amount)}</strong></td>
                      <td><StatusBadge status={order.status} /></td>
                      <td>{formatDate(order.created_at, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* CLIENTS */}
        <section className="panel admin-panel">
          <div className="panel-head"><div><h2>Clients</h2><p>Everyone with an ElytePOS account.</p></div></div>
          {loading ? <LoadingRows columns={6} /> : clients.length === 0 ? (
            <div className="panel-empty">No clients have registered yet.</div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Phone</th><th>Company</th><th>Role</th><th>Joined</th></tr>
                </thead>
                <tbody>
                  {clients.map((entry) => (
                    <tr key={entry.id}>
                      <td><strong>{entry.name || '—'}</strong></td>
                      <td>{entry.email || '—'}</td>
                      <td>{entry.phone || '—'}</td>
                      <td>{entry.company || '—'}</td>
                      <td><StatusBadge status={String(entry.role || 'client').toLowerCase() === 'admin' ? 'active' : 'trial'}>{entry.role || 'client'}</StatusBadge></td>
                      <td>{formatDate(entry.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* LICENCES */}
        <section className="panel admin-panel">
          <div className="panel-head"><div><h2>Licences</h2><p>Suspend or reinstate licences. Suspended licences fail the POS verification check.</p></div></div>
          {loading ? <LoadingRows columns={8} /> : licenses.length === 0 ? (
            <div className="panel-empty">No licences have been issued yet.</div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Licence key</th><th>Plan</th><th>Client</th><th>Business</th><th>Platform</th><th>Expires</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {licenses.map((license) => {
                    const suspended = String(license.status).toLowerCase() === 'suspended';
                    const action = suspended ? 'reinstate' : 'suspend';
                    return (
                      <tr key={license.id}>
                        <td><code className="muted-code" title={license.license_key}>{shortId(license.license_key)}</code></td>
                        <td><strong>{license.plan_name || license.plan_id || '—'}</strong></td>
                        <td>{license.client_name || license.email || '—'}</td>
                        <td>{license.business_type || '—'}</td>
                        <td className="capitalize">{license.platform || '—'}</td>
                        <td><span className="with-icon"><Clock3 size={14} /> {formatDate(license.expires_at)}</span></td>
                        <td><StatusBadge status={license.status} /></td>
                        <td>
                          <button
                            className={`btn btn-sm ${suspended ? 'btn-emerald' : 'btn-danger'}`}
                            disabled={Boolean(busyId)}
                            onClick={() => toggleLicense(license, action)}
                          >
                            {busyId === `${license.id}-${action}` && <Loader2 className="spin" size={14} />}
                            {suspended ? 'Reinstate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ACTIVITY / AUDIT */}
        <section className="panel admin-panel">
          <div className="panel-head">
            <div>
              <h2>Activity &amp; audit</h2>
              <p>{activity.length ? 'Latest recorded events.' : 'Audit events are not available — showing recent order activity.'}</p>
            </div>
          </div>
          {loading ? (
            <LoadingRows columns={3} />
          ) : activityItems.length === 0 ? (
            <div className="panel-empty">No activity recorded yet.</div>
          ) : (
            <ul className="activity-list">
              {activityItems.slice(0, 10).map((item, index) => (
                <li key={item.id || `${item.title}-${index}`}>
                  <span className="activity-icon"><PackageCheck size={16} /></span>
                  <span className="activity-body">
                    <strong>{item.title || item.action || 'Event'}</strong>
                    <small>{item.detail || item.message || item.description || ''}</small>
                  </span>
                  <span className="activity-time">
                    {item.at || item.created_at ? formatDate(item.at || item.created_at, true) : '—'}
                    {item.status && <StatusBadge status={item.status} />}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
