import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Cpu,
  CreditCard,
  Download,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import api from '../api';
import { formatDate, formatKES, shortId } from '../constants';
import { Brand } from '../components/Navbar';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import LicenseCard from '../components/LicenseCard';
import { useToast } from '../components/Toast';
import { useSiteAuth } from '../context/SiteAuthContext';

const TABS = [
  { id: 'licenses', label: 'Licences', icon: KeyRound },
  { id: 'orders', label: 'Orders', icon: Receipt },
  { id: 'mpesa', label: 'M-Pesa settings', icon: CreditCard },
  { id: 'keys', label: 'API keys', icon: Settings },
];

const MPESA_FIELDS = [
  { key: 'paybill', label: 'Paybill number', placeholder: 'e.g. 123456', hint: 'Used when customers pay to a Paybill.' },
  { key: 'till', label: 'Till number', placeholder: 'e.g. 987654', hint: 'Used for Buy Goods payments.' },
  { key: 'shortcode', label: 'M-Pesa shortcode', placeholder: 'e.g. 174379' },
  { key: 'passkey', label: 'M-Pesa passkey', placeholder: 'Leave blank to keep existing', secret: true },
  { key: 'consumer_key', label: 'Daraja consumer key', placeholder: 'Leave blank to keep existing', secret: true },
  { key: 'consumer_secret', label: 'Daraja consumer secret', placeholder: 'Leave blank to keep existing', secret: true },
];

const EMPTY_MPESA = {
  paybill: '',
  till: '',
  shortcode: '',
  passkey: '',
  consumer_key: '',
  consumer_secret: '',
  env: 'sandbox',
};

function isMasked(value) {
  return typeof value === 'string' && (value.includes('•') || value.includes('●') || /^\*{3,}/.test(value));
}

function LoadingRows({ columns = 5 }) {
  return (
    <div className="table-loading">
      {Array.from({ length: 3 }).map((_, row) => (
        <div key={row} className="loading-row">
          {Array.from({ length: columns }).map((__, col) => (
            <span key={col} className="skeleton" style={{ width: `${55 + ((row + col) % 4) * 12}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon size={26} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export default function ClientDashboard() {
  const { client, logout, isAdmin } = useSiteAuth();
  const toast = useToast();

  const [tab, setTab] = useState('licenses');
  const [data, setData] = useState({ licenses: [], orders: [], mpesa: null, keys: [] });
  const [loading, setLoading] = useState({ licenses: true, orders: false, mpesa: false, keys: false });
  const [keyLabel, setKeyLabel] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [newKey, setNewKey] = useState(null);
  const [mpesaForm, setMpesaForm] = useState(EMPTY_MPESA);
  const [mpesaOriginal, setMpesaOriginal] = useState(EMPTY_MPESA);
  const [savingMpesa, setSavingMpesa] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadTab = useCallback(
    async (target) => {
      setLoading((current) => ({ ...current, [target]: true }));
      try {
        if (target === 'licenses') {
          const response = await api.get('/client/licenses');
          setData((current) => ({ ...current, licenses: response?.data || [] }));
        } else if (target === 'orders') {
          const response = await api.get('/client/orders');
          setData((current) => ({ ...current, orders: response?.data || [] }));
        } else if (target === 'mpesa') {
          const response = await api.get('/client/mpesa');
          const settings = response?.data || EMPTY_MPESA;
          setData((current) => ({ ...current, mpesa: settings }));
          const form = { ...EMPTY_MPESA, ...settings };
          setMpesaForm(form);
          setMpesaOriginal(form);
        } else if (target === 'keys') {
          const response = await api.get('/client/api-keys');
          setData((current) => ({ ...current, keys: response?.data || [] }));
        }
      } catch (error) {
        toast.error(`Could not load ${TABS.find((item) => item.id === target)?.label.toLowerCase()}: ${error.message}`);
      } finally {
        setLoading((current) => ({ ...current, [target]: false }));
      }
    },
    [toast],
  );

  useEffect(() => {
    loadTab(tab);
  }, [tab, loadTab, refreshKey]);

  const refresh = () => setRefreshKey((value) => value + 1);

  const saveMpesa = async (event) => {
    event.preventDefault();
    const payload = {};
    MPESA_FIELDS.forEach((field) => {
      const value = mpesaForm[field.key] || '';
      const original = mpesaOriginal[field.key] || '';
      if (!isMasked(original) || value !== original) payload[field.key] = value;
    });
    payload.env = mpesaForm.env || 'sandbox';
    setSavingMpesa(true);
    try {
      const response = await api.put('/client/mpesa', payload);
      toast.success(response?.message || 'M-Pesa settings saved.');
      await loadTab('mpesa');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingMpesa(false);
    }
  };

  const createKey = async (event) => {
    event.preventDefault();
    setCreatingKey(true);
    try {
      const response = await api.post('/client/api-keys', { label: keyLabel.trim() || undefined });
      const created = response?.data || response || {};
      setNewKey({ key: created.key || '', prefix: created.prefix || '', label: keyLabel.trim() || 'API key' });
      setKeyLabel('');
      toast.success('API key created. Copy it now — it will not be shown again.');
      await loadTab('keys');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setCreatingKey(false);
    }
  };

  const copy = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied.`);
    } catch {
      toast.info('Select the text and copy it manually.');
    }
  };

  const activeLicenses = data.licenses.filter((item) => String(item.status).toLowerCase() === 'active').length;
  const totalSpend = data.orders
    .filter((order) => String(order.status).toLowerCase() === 'paid')
    .reduce((sum, order) => sum + (Number(order.amount) || 0), 0);

  return (
    <div className="dash-page">
      <header className="dash-header">
        <div className="container dash-header-inner">
          <Brand />
          <div className="dash-header-right">
            {isAdmin && (
              <Link to="/admin" className="btn btn-ghost btn-sm">Admin</Link>
            )}
            <span className="dash-role"><ShieldCheck size={14} /> Client</span>
            <span className="dash-user"><UserRound size={15} /> {client?.name || 'Client'}</span>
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
            <span className="eyebrow">Client portal</span>
            <h1>Welcome back, {String(client?.name || 'there').split(' ')[0]}.</h1>
            <p>Here is everything connected to your ElytePOS account.</p>
          </div>
          <Link to="/checkout" className="btn btn-primary btn-sm"><Plus size={16} /> Buy another licence</Link>
        </div>

        <div className="dash-stat-row">
          <div className="dash-stat"><span><KeyRound size={17} /></span><div><strong>{data.licenses.length}</strong><small>Total licences</small></div></div>
          <div className="dash-stat"><span><CheckCircle2 size={17} /></span><div><strong>{activeLicenses}</strong><small>Active licences</small></div></div>
          <div className="dash-stat"><span><Receipt size={17} /></span><div><strong>{data.orders.length}</strong><small>Orders placed</small></div></div>
          <div className="dash-stat"><span><CreditCard size={17} /></span><div><strong>{formatKES(totalSpend)}</strong><small>Total paid</small></div></div>
        </div>

        <div className="dash-tabs" role="tablist" aria-label="Portal sections">
          {TABS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                className={`dash-tab ${tab === item.id ? 'dash-tab-active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={17} /> {item.label}
              </button>
            );
          })}
        </div>

        {/* LICENCES */}
        {tab === 'licenses' && (
          <section className="dash-section">
            {loading.licenses ? (
              <div className="panel"><div className="panel-head"><h2>Licences</h2></div><LoadingRows columns={8} /></div>
            ) : data.licenses.length === 0 ? (
              <div className="panel">
                <EmptyState
                  icon={KeyRound}
                  title="No licences yet"
                  description="Your licences will appear here as soon as an M-Pesa payment is confirmed."
                  action={<Link to="/checkout" className="btn btn-primary btn-sm">Buy ElytePOS <ArrowRight size={15} /></Link>}
                />
              </div>
            ) : (
              <>
                <div className="panel">
                  <div className="panel-head">
                    <div><h2>Your licences</h2><p>{data.licenses.length} licence{data.licenses.length === 1 ? '' : 's'} on your account</p></div>
                    <button className="btn btn-ghost btn-sm" onClick={refresh}><RefreshCw size={15} /> Refresh</button>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Licence key</th>
                          <th>Plan</th>
                          <th>Business</th>
                          <th>Platform</th>
                          <th>Status</th>
                          <th>Expires</th>
                          <th>Machine</th>
                          <th>Last check</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.licenses.map((license) => (
                          <tr key={license.id || license.license_key}>
                            <td>
                              <button className="copy-text" onClick={() => copy(license.license_key, 'Licence key')} title={license.license_key}>
                                <code>{shortId(license.license_key)}</code> <Copy size={13} />
                              </button>
                            </td>
                            <td><strong>{license.plan_name || '—'}</strong><small className="cell-sub">{formatKES(license.amount)} · {license.duration_months || 1} mo</small></td>
                            <td>{license.business_type || '—'}</td>
                            <td className="capitalize">{license.platform || '—'}</td>
                            <td><StatusBadge status={license.status} /></td>
                            <td>
                              <span className="with-icon"><CalendarDays size={14} /> {formatDate(license.expires_at)}</span>
                              {license.expires_at && new Date(license.expires_at) < new Date() && <small className="cell-sub danger-text">Expired</small>}
                            </td>
                            <td><span className="with-icon"><Cpu size={14} /> {license.machine_id || shortId(license.id)}</span></td>
                            <td>{license.last_check_at ? formatDate(license.last_check_at, true) : 'Never'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="license-card-row">
                  {data.licenses.slice(0, 3).map((license) => (
                    <LicenseCard key={license.id || license.license_key} license={license} compact />
                  ))}
                </div>
                <div className="dash-note"><Bell size={16} /> We email and WhatsApp you 7, 3 and 1 days before a licence expires.</div>
              </>
            )}
          </section>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <section className="dash-section">
            <div className="panel">
              <div className="panel-head">
                <div><h2>Orders</h2><p>Every purchase and its M-Pesa payment status.</p></div>
                <button className="btn btn-ghost btn-sm" onClick={refresh}><RefreshCw size={15} /> Refresh</button>
              </div>
              {loading.orders ? (
                <LoadingRows columns={8} />
              ) : data.orders.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title="No orders yet"
                  description="Once you buy a plan, your order and M-Pesa receipt will show up here."
                  action={<Link to="/checkout" className="btn btn-primary btn-sm">Buy ElytePOS <ArrowRight size={15} /></Link>}
                />
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Plan</th>
                        <th>Business</th>
                        <th>Platform</th>
                        <th>Duration</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Receipt / date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.orders.map((order) => (
                        <tr key={order.id}>
                          <td><code className="muted-code" title={order.id}>{shortId(order.id)}</code></td>
                          <td><strong>{order.plan_name || order.plan_id || '—'}</strong></td>
                          <td>{order.business_type || '—'}</td>
                          <td className="capitalize">{order.platform || '—'}</td>
                          <td>{order.duration_months || 1} month{Number(order.duration_months) === 1 ? '' : 's'}</td>
                          <td><strong>{formatKES(order.amount)}</strong></td>
                          <td><StatusBadge status={order.status} /></td>
                          <td>
                            <span className="with-icon"><Receipt size={14} /> {order.mpesa_receipt || 'Pending'}</span>
                            <small className="cell-sub"><Clock3 size={12} /> {formatDate(order.created_at || order.paid_at, true)}</small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* M-PESA SETTINGS */}
        {tab === 'mpesa' && (
          <section className="dash-section">
            <div className="panel settings-panel">
              <div className="panel-head">
                <div>
                  <h2>M-Pesa settings</h2>
                  <p>Add your own Paybill, Till and Daraja credentials to route collections to your account.</p>
                </div>
                {data.mpesa?.configured && <StatusBadge status="configured" />}
              </div>
              {loading.mpesa ? (
                <LoadingRows columns={3} />
              ) : (
                <form onSubmit={saveMpesa} className="settings-form">
                  <div className="form-row">
                    {MPESA_FIELDS.slice(0, 2).map((field) => (
                      <label className="field" key={field.key}>
                        <span>{field.label}</span>
                        <input
                          type="text"
                          placeholder={field.placeholder}
                          value={mpesaForm[field.key] || ''}
                          onChange={(event) => setMpesaForm((current) => ({ ...current, [field.key]: event.target.value }))}
                        />
                        {field.hint && <small>{field.hint}</small>}
                      </label>
                    ))}
                  </div>
                  <div className="form-row">
                    {MPESA_FIELDS.slice(2, 4).map((field) => (
                      <label className="field" key={field.key}>
                        <span>{field.label}</span>
                        <input
                          type={field.secret ? 'password' : 'text'}
                          placeholder={field.placeholder}
                          value={mpesaForm[field.key] || ''}
                          onChange={(event) => setMpesaForm((current) => ({ ...current, [field.key]: event.target.value }))}
                          autoComplete="off"
                        />
                        {field.hint && <small>{field.hint}</small>}
                      </label>
                    ))}
                  </div>
                  <div className="form-row">
                    {MPESA_FIELDS.slice(4).map((field) => (
                      <label className="field" key={field.key}>
                        <span>{field.label}</span>
                        <input
                          type="password"
                          placeholder={field.placeholder}
                          value={mpesaForm[field.key] || ''}
                          onChange={(event) => setMpesaForm((current) => ({ ...current, [field.key]: event.target.value }))}
                          autoComplete="off"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="form-row">
                    <label className="field">
                      <span>Environment</span>
                      <select
                        value={mpesaForm.env || 'sandbox'}
                        onChange={(event) => setMpesaForm((current) => ({ ...current, env: event.target.value }))}
                      >
                        <option value="sandbox">Sandbox (testing)</option>
                        <option value="production">Production (live M-Pesa)</option>
                      </select>
                      <small>Switch to production only after your credentials are approved.</small>
                    </label>
                    <div className="settings-tip">
                      <ShieldCheck size={19} />
                      <div>
                        <strong>Secrets are masked</strong>
                        <p>Leave a masked value untouched to keep it. Your keys are stored encrypted and never shown again in full.</p>
                      </div>
                    </div>
                  </div>
                  <div className="panel-foot">
                    <button type="submit" className="btn btn-primary" disabled={savingMpesa}>
                      {savingMpesa ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
                      {savingMpesa ? 'Saving…' : 'Save settings'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        )}

        {/* API KEYS */}
        {tab === 'keys' && (
          <section className="dash-section">
            <div className="panel">
              <div className="panel-head">
                <div><h2>API keys</h2><p>Use a key to connect your own systems to ElytePOS.</p></div>
              </div>
              <form className="key-create" onSubmit={createKey}>
                <input
                  type="text"
                  placeholder="Key label, e.g. Stock sync"
                  value={keyLabel}
                  onChange={(event) => setKeyLabel(event.target.value)}
                  maxLength={60}
                />
                <button className="btn btn-primary btn-sm" disabled={creatingKey}>
                  {creatingKey ? <Loader2 className="spin" size={15} /> : <Plus size={15} />} Create key
                </button>
              </form>
              {loading.keys ? (
                <LoadingRows columns={4} />
              ) : data.keys.length === 0 ? (
                <EmptyState
                  icon={KeyRound}
                  title="No API keys yet"
                  description="Create a key to integrate ElytePOS with your website, accounting tool or warehouse system."
                />
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr><th>Label</th><th>Key prefix</th><th>Created</th><th>Last used</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {data.keys.map((key) => (
                        <tr key={key.id}>
                          <td><strong>{key.label || 'API key'}</strong></td>
                          <td><code className="muted-code">{key.prefix}{'••••••••'}</code></td>
                          <td>{formatDate(key.created_at)}</td>
                          <td>{key.last_used_at ? formatDate(key.last_used_at, true) : 'Never used'}</td>
                          <td><StatusBadge status="active" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="dash-note"><AlertCircle size={16} /> Treat API keys like passwords. The full key is displayed only once when you create it.</div>
          </section>
        )}
      </div>

      <Modal
        open={Boolean(newKey)}
        onClose={() => setNewKey(null)}
        title="Your new API key"
        description="Copy this key now. For your security it will not be shown again."
        footer={<button className="btn btn-primary" onClick={() => setNewKey(null)}>Done</button>}
      >
        <div className="new-key-box">
          <code>{newKey?.key}</code>
          <button className="btn btn-ghost btn-sm" onClick={() => copy(newKey?.key || '', 'API key')}><Copy size={15} /> Copy</button>
        </div>
        <div className="new-key-meta">
          <span><Building2 size={14} /> {newKey?.label}</span>
          <span><KeyRound size={14} /> Prefix {newKey?.prefix}</span>
        </div>
        <p className="new-key-warning"><AlertCircle size={15} /> Store this key in a password manager before closing this window.</p>
      </Modal>
    </div>
  );
}
