import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Globe,
  MessageCircle,
  Package,
  RefreshCw,
  Save,
  Settings as SettingsIcon,
  ShoppingBag,
  Truck,
  Upload
} from 'lucide-react';
import { api, formatDateTime, formatMoney } from '../api';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';

const STATUSES = ['pending', 'processing', 'dispatched', 'delivered'];
const STATUS_META = {
  pending: { label: 'Pending', badge: 'badge-warning' },
  processing: { label: 'Processing', badge: 'badge-info' },
  dispatched: { label: 'Dispatched', badge: 'badge-info' },
  delivered: { label: 'Delivered', badge: 'badge-success' }
};
const NEXT_ACTIONS = [
  { status: 'processing', label: 'Process', Icon: Package },
  { status: 'dispatched', label: 'Dispatch', Icon: Truck },
  { status: 'delivered', label: 'Deliver', Icon: CheckCircle2 }
];

const THEME_OPTIONS = [
  { id: 'emerald', name: 'Emerald Elegance', colors: ['#065f46', '#c9a227', '#f5faf7'] },
  { id: 'sunset', name: 'Amber Sunset', colors: ['#c2410c', '#f59e0b', '#fff8f0'] },
  { id: 'midnight', name: 'Midnight Blue', colors: ['#1e3a8a', '#38bdf8', '#f3f7fc'] },
  { id: 'rose', name: 'Rose Boutique', colors: ['#be185d', '#f472b6', '#fff5f8'] },
  { id: 'mono', name: 'Monochrome Minimal', colors: ['#18181b', '#71717a', '#fafafa'] }
];

const BUSINESS_TYPES = [
  { id: 'boutique', label: 'Boutique / Fashion' },
  { id: 'wines-spirits', label: 'Wines & Spirits' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'mini-supermarket', label: 'Mini-Supermarket' },
  { id: 'pharmacy', label: 'Pharmacy' },
  { id: 'general', label: 'General / Other' }
];

const DEFAULT_SETUP = {
  logo_url: '', business_name: '', tagline: '', about: '', address: '', phone: '', email: '',
  theme: 'emerald', slider_style: 'auto', business_type: 'wines-spirits',
  mpesa_paybill: '', mpesa_till: '', whatsapp_number: '', delivery_fee: '0'
};

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: String(status || 'Unknown'), badge: 'badge-muted' };
  return <span className={`badge ${meta.badge}`}>{meta.label}</span>;
}

function normalizeSetup(data = {}) {
  return {
    ...DEFAULT_SETUP,
    ...Object.fromEntries(Object.keys(DEFAULT_SETUP).map((key) => [key, data[key] ?? DEFAULT_SETUP[key]])),
    slider_style: !data.slider_style || data.slider_style === 'classic' ? 'auto' : data.slider_style,
    delivery_fee: String(Number(data.delivery_fee) || 0)
  };
}

function describeWhatsApp(result) {
  if (!result) return null;
  if (result.sent) return { tone: 'ok', text: 'WhatsApp status update sent to the customer.' };
  return { tone: 'warn', text: `WhatsApp notification not sent: ${result.reason || 'not configured'}` };
}

export default function StoreOrders() {
  const toast = useToast();
  const [tab, setTab] = useState('orders');

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [detail, setDetail] = useState(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [whatsappStatus, setWhatsappStatus] = useState(null);

  const [setup, setSetup] = useState(DEFAULT_SETUP);
  const [loadingSetup, setLoadingSetup] = useState(true);
  const [savingSetup, setSavingSetup] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const loadOrders = useCallback(() => {
    let active = true;
    setLoadingOrders(true);
    api.get('/store/admin/orders', { status: statusFilter, from, to, limit: 100 })
      .then((res) => { if (active) setOrders(res.data || []); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoadingOrders(false); });
    return () => { active = false; };
  }, [statusFilter, from, to, toast]);

  const loadSetup = useCallback(() => {
    let active = true;
    setLoadingSetup(true);
    api.get('/store/admin/settings')
      .then((res) => { if (active) setSetup(normalizeSetup(res.data || res)); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoadingSetup(false); });
    return () => { active = false; };
  }, [toast]);

  useEffect(() => { if (tab === 'orders') loadOrders(); }, [tab, loadOrders]);
  useEffect(() => { if (tab === 'setup') loadSetup(); }, [tab, loadSetup]);

  const openDetail = (order) => {
    setDetail(order);
    setWhatsappStatus(null);
  };

  const changeStatus = async (nextStatus, label) => {
    if (!detail) return;
    setStatusSaving(true);
    try {
      const res = await api.post(`/store/admin/orders/${detail.id}/status`, {
        status: nextStatus,
        note: `Marked ${label.toLowerCase()} from the POS dashboard`
      });
      setDetail(res.data || detail);
      setWhatsappStatus(describeWhatsApp(res.whatsapp?.customer));
      toast.success(res.message || `Order marked as ${nextStatus}`);
      loadOrders();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setStatusSaving(false);
    }
  };

  const updateSetup = (field, value) => setSetup((current) => ({ ...current, [field]: value }));

  const saveSetup = async (event) => {
    event.preventDefault();
    setSavingSetup(true);
    try {
      const res = await api.put('/store/admin/settings', {
        ...setup,
        delivery_fee: Number(setup.delivery_fee) || 0
      });
      setSetup(normalizeSetup(res.data || setup));
      toast.success(res.message || 'Store setup saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSetup(false);
    }
  };

  const uploadLogo = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Please choose a PNG, JPEG or WebP image');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo must be 2MB or smaller');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setUploadingLogo(true);
      try {
        const res = await api.post('/store/admin/logo', {
          filename: file.name,
          dataBase64: String(reader.result || '')
        });
        updateSetup('logo_url', res.logo_url || res.data?.logo_url || '');
        toast.success('Store logo uploaded');
      } catch (err) {
        toast.error(err.message);
      } finally {
        setUploadingLogo(false);
      }
    };
    reader.onerror = () => toast.error('Could not read the selected file');
    reader.readAsDataURL(file);
  };

  const currentStep = detail ? STATUSES.indexOf(detail.status) : -1;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Online store</h1>
          <p className="muted">Manage customer orders from the storefront and configure how your shop looks.</p>
        </div>
        <a className="btn btn-secondary" href="/store" target="_blank" rel="noreferrer">
          <Globe size={16} /> View storefront <ExternalLink size={13} />
        </a>
      </div>

      <div className="tabs">
        <button type="button" className={`tab ${tab === 'orders' ? 'tab-active' : ''}`} onClick={() => setTab('orders')}>
          <ShoppingBag size={16} /> Online orders
        </button>
        <button type="button" className={`tab ${tab === 'setup' ? 'tab-active' : ''}`} onClick={() => setTab('setup')}>
          <SettingsIcon size={16} /> Store setup
        </button>
      </div>

      {tab === 'orders' ? (
        <div className="card">
          <div className="card-header">
            <div>
              <h2>Orders</h2>
              <p>Orders placed through your online storefront. Click any row for details.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadOrders}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          <div className="filters-bar">
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>{STATUS_META[status].label}</option>
              ))}
            </select>
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="From date" />
            <span className="muted">to</span>
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="To date" />
            {(statusFilter || from || to) && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStatusFilter(''); setFrom(''); setTo(''); }}>
                Clear filters
              </button>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th className="text-right">Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Placed</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loadingOrders ? (
                  <tr><td colSpan={8} className="muted">Loading orders…</td></tr>
                ) : orders.length === 0 ? (
                  <tr><td colSpan={8} className="muted">No online orders found for these filters.</td></tr>
                ) : orders.map((order) => (
                  <tr key={order.id} className="store-order-row" onClick={() => openDetail(order)}>
                    <td><strong className="mono">{order.order_no}</strong></td>
                    <td>{order.customer_name}</td>
                    <td className="mono">{order.customer_phone}</td>
                    <td className="text-right"><strong>{formatMoney(order.total)}</strong></td>
                    <td>
                      <span>{order.payment_method === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'}</span>
                      {order.payment_reference && <small className="block mono">{order.payment_reference}</small>}
                    </td>
                    <td><StatusBadge status={order.status} /></td>
                    <td className="muted">{formatDateTime(order.created_at)}</td>
                    <td className="text-right">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={(event) => { event.stopPropagation(); openDetail(order); }}>
                        <Eye size={14} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <form className="page" onSubmit={saveSetup}>
          <div className="store-notice">
            <Globe size={16} />
            <span>Your storefront is served at <a href="/store" target="_blank" rel="noreferrer"><strong>/store</strong></a>. Changes here appear immediately on the shopping page.</span>
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>Branding</h2><p>Logo, name and introduction shown at the top of the storefront.</p></div>
            </div>
            <div className="form-grid">
              <div className="field field-full">
                <span>Store logo (PNG, JPEG or WebP · max 2MB)</span>
                <div className="store-upload-row">
                  <div className="store-logo-preview">
                    {setup.logo_url ? (
                      <img src={setup.logo_url} alt="Store logo preview" />
                    ) : (
                      <div className="store-logo-placeholder">{(setup.business_name || 'S').charAt(0).toUpperCase()}</div>
                    )}
                  </div>
                  <div className="store-upload-controls">
                    <label className="btn btn-secondary btn-sm">
                      <Upload size={14} /> {uploadingLogo ? 'Uploading…' : 'Upload logo'}
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadLogo} disabled={uploadingLogo} style={{ display: 'none' }} />
                    </label>
                    {setup.logo_url && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateSetup('logo_url', '')}>Remove logo</button>
                    )}
                    <small className="muted">Saved at /uploads and displayed in the store header.</small>
                  </div>
                </div>
              </div>
              <label className="field">
                <span>Business name</span>
                <input value={setup.business_name} onChange={(e) => updateSetup('business_name', e.target.value)} placeholder="Your business name" />
              </label>
              <label className="field">
                <span>Tagline</span>
                <input value={setup.tagline} onChange={(e) => updateSetup('tagline', e.target.value)} placeholder="Short line under your name" />
              </label>
              <label className="field field-full">
                <span>About</span>
                <textarea rows={3} value={setup.about} onChange={(e) => updateSetup('about', e.target.value)} placeholder="Tell customers about your store" />
              </label>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>Contact &amp; delivery</h2><p>Shown in the header, footer and checkout.</p></div>
            </div>
            <div className="form-grid">
              <label className="field field-full">
                <span>Address</span>
                <input value={setup.address} onChange={(e) => updateSetup('address', e.target.value)} placeholder="Street, town, landmark" />
              </label>
              <label className="field">
                <span>Phone</span>
                <input value={setup.phone} onChange={(e) => updateSetup('phone', e.target.value)} placeholder="07XX XXX XXX" />
              </label>
              <label className="field">
                <span>Email</span>
                <input value={setup.email} onChange={(e) => updateSetup('email', e.target.value)} placeholder="hello@example.co.ke" />
              </label>
              <label className="field">
                <span>WhatsApp number</span>
                <input value={setup.whatsapp_number} onChange={(e) => updateSetup('whatsapp_number', e.target.value)} placeholder="2547XXXXXXXX or 07XXXXXXXX" />
                <small className="muted">Used for the WhatsApp button and order notifications.</small>
              </label>
              <label className="field">
                <span>Delivery fee (KSh)</span>
                <input type="number" min="0" step="0.01" value={setup.delivery_fee} onChange={(e) => updateSetup('delivery_fee', e.target.value)} />
              </label>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>Appearance</h2><p>Pick a theme, hero slider style and business type.</p></div>
            </div>
            <div className="field">
              <span>Theme</span>
              <div className="store-theme-grid">
                {THEME_OPTIONS.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={`store-theme-option ${setup.theme === theme.id ? 'active' : ''}`}
                    onClick={() => updateSetup('theme', theme.id)}
                  >
                    <span className="store-theme-swatches">
                      {theme.colors.map((color) => <span key={color} className="store-theme-swatch" style={{ background: color }} />)}
                    </span>
                    <strong>{theme.name}</strong>
                  </button>
                ))}
              </div>
            </div>
            <div className="form-grid" style={{ marginTop: 14 }}>
              <label className="field">
                <span>Business type</span>
                <select value={setup.business_type} onChange={(e) => updateSetup('business_type', e.target.value)}>
                  {BUSINESS_TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Hero slider content</span>
                <select value={setup.slider_style} onChange={(e) => updateSetup('slider_style', e.target.value)}>
                  <option value="auto">Auto (match business type)</option>
                  {BUSINESS_TYPES.map((type) => <option key={type.id} value={type.id}>{type.label} slides</option>)}
                </select>
              </label>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div><h2>M-Pesa details</h2><p>Displayed to customers when they choose M-Pesa at checkout.</p></div>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Paybill number</span>
                <input value={setup.mpesa_paybill} onChange={(e) => updateSetup('mpesa_paybill', e.target.value)} placeholder="e.g. 1234567" />
              </label>
              <label className="field">
                <span>Till number</span>
                <input value={setup.mpesa_till} onChange={(e) => updateSetup('mpesa_till', e.target.value)} placeholder="e.g. 123456" />
              </label>
            </div>
          </div>

          <div className="settings-save">
            <button type="submit" className="btn btn-primary" disabled={savingSetup || loadingSetup}>
              <Save size={16} /> {savingSetup ? 'Saving…' : 'Save store setup'}
            </button>
          </div>
        </form>
      )}

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Order ${detail.order_no}` : ''}
        subtitle={detail ? `Placed ${formatDateTime(detail.created_at)}` : ''}
        size="lg"
        footer={detail && (
          <>
            <StatusBadge status={detail.status} />
            {NEXT_ACTIONS.map(({ status, label, Icon }) => (
              <button
                key={status}
                type="button"
                className={`btn ${status === STATUSES[currentStep + 1] ? 'btn-primary' : 'btn-secondary'}`}
                disabled={statusSaving || STATUSES.indexOf(status) <= currentStep}
                onClick={() => changeStatus(status, label)}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </>
        )}
      >
        {detail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="detail-grid">
              <div><span>Customer</span><strong>{detail.customer_name}</strong></div>
              <div><span>Phone</span><strong className="mono">{detail.customer_phone}</strong></div>
              <div><span>Delivery address</span><strong>{detail.customer_address}</strong></div>
              <div><span>Payment</span><strong>{detail.payment_method === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'}{detail.payment_reference ? ` · ${detail.payment_reference}` : ''}</strong></div>
              <div><span>Subtotal</span><strong>{formatMoney(detail.subtotal)}</strong></div>
              <div><span>Delivery fee</span><strong>{formatMoney(detail.delivery_fee)}</strong></div>
              <div><span>Total</span><strong className="text-emerald">{formatMoney(detail.total)}</strong></div>
              <div><span>Payment status</span><strong>{detail.payment_status}</strong></div>
            </div>
            {detail.notes && <div className="store-notice"><MessageCircle size={15} /><span><strong>Notes:</strong> {detail.notes}</span></div>}

            {whatsappStatus && (
              <div className={`store-notice ${whatsappStatus.tone === 'warn' ? 'store-notice-warn' : ''}`}>
                <MessageCircle size={15} /><span>{whatsappStatus.text}</span>
              </div>
            )}

            <div>
              <h3 style={{ marginBottom: 8 }}>Items</h3>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Product</th><th>Portion</th><th className="text-right">Qty</th><th className="text-right">Unit price</th><th className="text-right">Total</th></tr></thead>
                  <tbody>
                    {(detail.items || []).map((item) => (
                      <tr key={item.id}>
                        <td><strong>{item.product_name}</strong></td>
                        <td className="muted">{item.portion_name || '—'}</td>
                        <td className="text-right">{item.quantity}</td>
                        <td className="text-right">{formatMoney(item.unit_price)}</td>
                        <td className="text-right"><strong>{formatMoney(item.line_total)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 style={{ marginBottom: 10 }}>Event timeline</h3>
              <div className="store-status-timeline">
                {(detail.events || []).map((event) => (
                  <div key={event.id} className="store-status-event">
                    <span className="store-status-dot"><Clock size={12} /></span>
                    <div>
                      <div><StatusBadge status={event.status} /> <span className="muted small">{formatDateTime(event.created_at)}</span></div>
                      {event.note && <p className="muted small" style={{ marginTop: 3 }}>{event.note}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
