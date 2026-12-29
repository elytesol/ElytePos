import { useCallback, useEffect, useState } from 'react';
import { formatDateTime, formatMoney, getOrder, whatsappUrl } from '../api.js';
import { STATUS_DESCRIPTIONS, STATUS_LABELS, STATUS_STEPS, statusStepIndex } from '../themes.js';
import { Icon } from './Icons.jsx';

export default function TrackOrder({ orderNo, onNavigate, storeInfo }) {
  const [order, setOrder] = useState(null);
  const [store, setStore] = useState(storeInfo || {});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    getOrder(orderNo)
      .then((result) => {
        if (!active) return;
        setOrder(result.order || result);
        if (result.store) setStore(result.store);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderNo]);

  useEffect(() => load(), [load]);

  const currency = store?.currency_symbol || 'KSh';
  const eventsByStatus = {};
  for (const event of (order?.events || [])) eventsByStatus[event.status] = event;
  const currentIndex = statusStepIndex(order?.status);
  const waLink = store?.whatsapp_number
    ? whatsappUrl(store.whatsapp_number, `Hello, I would like to check on order ${orderNo}.`)
    : '';

  return (
    <div className="store-track-page">
      <div className="store-track-head">
        <button type="button" className="store-text-btn" onClick={() => onNavigate('/store')}>
          <Icon name="left" size={16} /> Back to store
        </button>
        <button type="button" className="store-ghost-btn" onClick={load}>
          <Icon name="refresh" size={15} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="store-panel store-track-state"><Icon name="clock" size={28} /><p>Looking up your order…</p></div>
      ) : error || !order ? (
        <div className="store-panel store-track-state">
          <Icon name="package" size={32} />
          <h2>Order not found</h2>
          <p>{error || 'We could not find an order with that number. Please check and try again.'}</p>
          <button type="button" className="store-primary-btn" onClick={() => onNavigate('/store')}>Return to catalogue</button>
        </div>
      ) : (
        <>
          <div className="store-panel store-track-hero">
            <div>
              <span className="store-eyebrow">Order tracking</span>
              <h1>{order.order_no}</h1>
              <p>Placed {formatDateTime(order.created_at)} · {order.customer_name}</p>
            </div>
            <span className={`store-status-pill status-${order.status}`}>
              {STATUS_LABELS[order.status] || order.status}
            </span>
          </div>

          <div className="store-track-grid">
            <section className="store-panel">
              <h2>Order progress</h2>
              <div className="store-timeline">
                {STATUS_STEPS.map((step, index) => {
                  const event = eventsByStatus[step];
                  const done = index <= currentIndex;
                  const isCurrent = index === currentIndex;
                  return (
                    <div key={step} className={`store-timeline-step ${done ? 'done' : ''} ${isCurrent ? 'current' : ''}`}>
                      <span className="store-timeline-marker">
                        {index < currentIndex || (isCurrent && order.status === 'delivered') ? <Icon name="check" size={14} /> : index + 1}
                      </span>
                      <div className="store-timeline-copy">
                        <strong>{STATUS_LABELS[step]}</strong>
                        <small>{STATUS_DESCRIPTIONS[step]}</small>
                        {event && (
                          <span className="store-timeline-time">
                            {formatDateTime(event.created_at)}{event.note ? ` · ${event.note}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="store-panel">
              <h2>Order details</h2>
              <div className="store-detail-list">
                <div><span>Customer</span><strong>{order.customer_name}</strong></div>
                <div><span>Phone</span><strong>{order.customer_phone}</strong></div>
                <div><span>Delivery address</span><strong>{order.customer_address}</strong></div>
                <div><span>Payment method</span><strong>{order.payment_method === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'}</strong></div>
                {order.payment_reference && <div><span>Payment reference</span><strong className="store-mono">{order.payment_reference}</strong></div>}
                <div><span>Payment status</span><strong>{order.payment_status || 'PENDING'}</strong></div>
                {order.notes && <div><span>Notes</span><strong>{order.notes}</strong></div>}
              </div>

              <h3 className="store-subheading">Items</h3>
              <div className="store-track-items">
                {(order.items || []).map((item) => (
                  <div key={item.id} className="store-track-item">
                    <div>
                      <strong>{item.product_name}</strong>
                      {item.portion_name && <small> · {item.portion_name}</small>}
                      <small className="store-muted">{item.quantity} × {formatMoney(item.unit_price, currency)}</small>
                    </div>
                    <strong>{formatMoney(item.line_total, currency)}</strong>
                  </div>
                ))}
              </div>

              <div className="store-order-summary">
                <div><span>Subtotal</span><span>{formatMoney(order.subtotal, currency)}</span></div>
                <div><span>Delivery</span><span>{Number(order.delivery_fee) > 0 ? formatMoney(order.delivery_fee, currency) : 'Free'}</span></div>
                <div className="store-summary-total"><span>Total</span><strong>{formatMoney(order.total, currency)}</strong></div>
              </div>

              {waLink && (
                <a className="store-wa-btn store-wa-full" href={waLink} target="_blank" rel="noreferrer">
                  <Icon name="whatsapp" size={17} /> Contact us on WhatsApp
                </a>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
