import { useState } from 'react';
import { formatDateTime, formatMoney, getOrder, lookupOrders } from '../api.js';
import { STATUS_LABELS, STATUS_STEPS, statusStepIndex } from '../themes.js';
import { paymentLabel } from '../utils.js';
import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import { EmptyState, StatusPill } from './Ui.jsx';

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

function matchesPhone(orderPhone, enteredPhone) {
  const orderDigits = digitsOnly(orderPhone);
  const enteredDigits = digitsOnly(enteredPhone);
  if (!enteredDigits) return true;
  return orderDigits.includes(enteredDigits) || enteredDigits.includes(orderDigits);
}

function normalizeResults(payload) {
  const candidate = payload?.orders ?? payload?.data?.orders ?? payload?.data ?? payload?.order ?? payload;
  if (Array.isArray(candidate)) return candidate.filter((item) => item && item.order_no);
  if (candidate && candidate.order_no) return [candidate];
  return [];
}

export default function OrdersPage({ currency, navigate, onTrackPrompt }) {
  const [orderNo, setOrderNo] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState(null);

  const search = async (event) => {
    event.preventDefault();
    const cleanOrderNo = orderNo.trim();
    if (!cleanOrderNo) return;
    setLoading(true);
    setError('');
    setOrders(null);

    try {
      const payload = await lookupOrders({ order_no: cleanOrderNo, phone: phone.trim() });
      const result = normalizeResults(payload);
      if (!result.length) throw new Error('No orders matched those details.');
      setOrders(result);
    } catch {
      /* Optional lookup endpoint not available yet: fall back to single order lookup. */
      try {
        const result = await getOrder(cleanOrderNo);
        const order = result?.order || result;
        if (!order || !order.order_no) throw new Error('Order not found');
        if (phone.trim() && !matchesPhone(order.customer_phone, phone)) {
          throw new Error('No order with that number matches the phone number you entered.');
        }
        setOrders([order]);
      } catch (err) {
        setError(err.message || 'We could not find an order with that number. Please check and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'My orders' }]} navigate={navigate} />
      <div className="store-container store-inner-page">
        <div className="store-page-intro">
          <span className="store-eyebrow">Customer care</span>
          <h1>My orders</h1>
          <p>Look up an order using the order number from your confirmation message.</p>
        </div>

        <div className="store-orders-layout">
          <div className="store-panel store-orders-lookup">
            <h2>Find your order</h2>
            <form onSubmit={search}>
              <label className="store-field">
                <span>Order number *</span>
                <input
                  required
                  value={orderNo}
                  onChange={(event) => setOrderNo(event.target.value)}
                  placeholder="e.g. WEB-20261229-0001"
                  aria-label="Order number"
                />
              </label>
              <label className="store-field">
                <span>Phone number (optional)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="07XX XXX XXX"
                  aria-label="Phone number"
                />
              </label>
              <button type="submit" className="store-primary-btn store-submit-btn" disabled={loading}>
                {loading ? 'Looking up…' : <>Look up order <Icon name="search" size={16} /></>}
              </button>
            </form>
            <div className="store-orders-help">
              <p>Need your tracking number or have a question? We can help on WhatsApp.</p>
              <button type="button" className="store-text-btn" onClick={onTrackPrompt}>
                <Icon name="package" size={15} /> Track by order number
              </button>
            </div>
          </div>

          <div className="store-orders-results">
            {error && <div className="store-error" role="alert">{error}</div>}

            {loading && (
              <div className="store-panel store-loading-inline"><Icon name="clock" size={24} /><p>Looking up your order…</p></div>
            )}

            {!loading && orders === null && !error && (
              <div className="store-panel store-orders-placeholder">
                <span className="store-empty-icon"><Icon name="package" size={28} /></span>
                <h3>Your orders will appear here</h3>
                <p>Enter an order number to see its status, items and full tracking timeline.</p>
              </div>
            )}

            {!loading && orders && orders.length > 0 && (
              <>
                <h2 className="store-orders-results-title">{orders.length} order{orders.length === 1 ? '' : 's'} found</h2>
                {orders.map((order) => {
                  const currentIndex = statusStepIndex(order.status);
                  return (
                    <article className="store-panel store-order-card" key={order.order_no}>
                      <div className="store-order-card-head">
                        <div>
                          <span className="store-eyebrow">{formatDateTime(order.created_at)}</span>
                          <h3 className="store-mono">{order.order_no}</h3>
                          <small className="store-muted">{order.customer_name} · {paymentLabel(order.payment_method)}</small>
                        </div>
                        <StatusPill status={order.status} />
                      </div>

                      <div className="store-mini-stepper" aria-label={`Order status: ${STATUS_LABELS[order.status] || order.status}`}>
                        {STATUS_STEPS.map((step, index) => (
                          <div key={step} className={`store-mini-step ${index <= currentIndex ? 'done' : ''} ${index === currentIndex ? 'current' : ''}`}>
                            <span>{index <= currentIndex ? <Icon name="check" size={12} /> : index + 1}</span>
                            <small>{STATUS_LABELS[step]}</small>
                          </div>
                        ))}
                      </div>

                      <div className="store-order-card-items">
                        {(order.items || []).map((item, index) => (
                          <div key={item.id || index}>
                            <span>{item.product_name}{item.portion_name ? ` · ${item.portion_name}` : ''} × {item.quantity}</span>
                            <strong>{formatMoney(item.line_total, currency)}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="store-order-card-foot">
                        <span>Total <strong>{formatMoney(order.total, currency)}</strong></span>
                        <button type="button" className="store-primary-btn" onClick={() => navigate(`/store/track/${encodeURIComponent(order.order_no)}`)}>
                          Track order <Icon name="arrow" size={15} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </>
            )}

            {!loading && orders && orders.length === 0 && !error && (
              <EmptyState icon="search" title="No orders found" text="Check the order number and try again." />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
