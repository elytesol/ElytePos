import { formatMoney, whatsappUrl } from '../api.js';
import { cartSubtotal, cartTotal, deliveryFee, paymentLabel } from '../utils.js';
import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import { EmptyState } from './Ui.jsx';

export default function CheckoutPage({
  cart, store, businessName, currency, form, setForm,
  submitting, error, confirmation, onSubmitOrder, onTrackOrder, navigate
}) {
  const subtotal = cartSubtotal(cart);
  const fee = deliveryFee(store);
  const total = cartTotal(cart, store);
  const paybill = confirmation?.mpesa_paybill ?? store?.mpesa_paybill ?? '';
  const till = confirmation?.mpesa_till ?? store?.mpesa_till ?? '';
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const waLink = confirmation && (store?.whatsapp_number || store?.phone)
    ? whatsappUrl(store.whatsapp_number || store.phone, `Hello ${businessName}, I just placed order ${confirmation.order_no}.`)
    : '';

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'Cart', to: '/store/cart' }, { label: confirmation ? 'Order confirmed' : 'Checkout' }]} navigate={navigate} />
      <div className="store-container store-inner-page">
        <div className="store-page-intro">
          <span className="store-eyebrow">{confirmation ? 'Order received' : 'Secure checkout'}</span>
          <h1>{confirmation ? 'Thank you for your order' : 'Checkout'}</h1>
          <p>{confirmation ? 'We have received your order and will be in touch shortly.' : 'Complete your details below to place your order.'}</p>
        </div>

        {confirmation ? (
          <div className="store-panel store-checkout-confirmation">
            <div className="store-success-mark"><Icon name="check" size={30} /></div>
            <h2>Order {confirmation.order_no} confirmed</h2>
            <p>Thank you, {confirmation.customer_name || 'friend'}! Your order is now being prepared.</p>
            <div className="store-confirm-box">
              <span>Order number</span><strong className="store-mono">{confirmation.order_no}</strong>
              <span>Total</span><strong>{formatMoney(confirmation.total, currency)}</strong>
              <span>Payment method</span><strong>{paymentLabel(confirmation.payment_method)}</strong>
              {confirmation.customer_phone && <><span>Phone</span><strong>{confirmation.customer_phone}</strong></>}
            </div>

            {confirmation.payment_method === 'MPESA' ? (
              <div className="store-payment-instructions">
                <strong><Icon name="card" size={16} /> M-Pesa payment instructions</strong>
                {(paybill || till) ? (
                  <ul>
                    {paybill && <li>Paybill number: <b>{paybill}</b></li>}
                    {till && <li>Till number: <b>{till}</b></li>}
                    <li>Reference: <b>{confirmation.payment_reference || confirmation.order_no}</b></li>
                    <li>Amount: <b>{formatMoney(confirmation.total, currency)}</b></li>
                  </ul>
                ) : (
                  <p>Complete your M-Pesa payment using the details sent to your phone. Quote <b>{confirmation.order_no}</b> as your reference.</p>
                )}
              </div>
            ) : (
              <div className="store-payment-instructions">
                <strong><Icon name="card" size={16} /> Cash on delivery</strong>
                <p>Please have <b>{formatMoney(confirmation.total, currency)}</b> ready when your order arrives.</p>
              </div>
            )}

            <div className="store-confirm-actions">
              <button type="button" className="store-primary-btn" onClick={() => onTrackOrder(confirmation.order_no)}>
                Track your order <Icon name="arrow" size={16} />
              </button>
              {waLink && (
                <a className="store-wa-btn" href={waLink} target="_blank" rel="noreferrer">
                  <Icon name="whatsapp" size={17} /> Chat on WhatsApp
                </a>
              )}
              <button type="button" className="store-ghost-btn" onClick={() => navigate('/store/orders')}>View my orders</button>
              <button type="button" className="store-text-btn" onClick={() => navigate('/store/shop')}>Continue shopping</button>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <EmptyState
            icon="cart"
            title="Nothing to check out"
            text="Your cart is empty. Add a few products before proceeding."
            actionLabel="Browse products"
            onAction={() => navigate('/store/shop')}
          />
        ) : (
          <form className="store-checkout-layout" onSubmit={(event) => { event.preventDefault(); onSubmitOrder(); }}>
            <div className="store-checkout-main">
              <section className="store-panel">
                <div className="store-checkout-section-head">
                  <span className="store-checkout-step">1</span>
                  <div><h2>Contact &amp; delivery details</h2><p>We will use these details to confirm and deliver your order.</p></div>
                </div>
                <div className="store-form-grid">
                  <label className="store-field">
                    <span>Full name *</span>
                    <input required maxLength={120} value={form.customer_name} onChange={(e) => update('customer_name', e.target.value)} placeholder="Your full name" autoComplete="name" />
                  </label>
                  <label className="store-field">
                    <span>Phone number *</span>
                    <input required type="tel" maxLength={30} value={form.customer_phone} onChange={(e) => update('customer_phone', e.target.value)} placeholder="07XX XXX XXX" autoComplete="tel" />
                  </label>
                  <label className="store-field store-field-full">
                    <span>Delivery address *</span>
                    <input required maxLength={300} value={form.customer_address} onChange={(e) => update('customer_address', e.target.value)} placeholder="Street, estate, building or landmark" autoComplete="street-address" />
                  </label>
                  <label className="store-field store-field-full">
                    <span>Order notes (optional)</span>
                    <textarea rows={3} maxLength={1000} value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Delivery instructions or special requests" />
                  </label>
                </div>
              </section>

              <section className="store-panel">
                <div className="store-checkout-section-head">
                  <span className="store-checkout-step">2</span>
                  <div><h2>Payment method</h2><p>Choose how you would like to pay for your order.</p></div>
                </div>
                <div className="store-payment-options">
                  <label className={`store-payment-option ${form.payment_method === 'MPESA' ? 'selected' : ''}`}>
                    <input type="radio" name="payment_method" value="MPESA" checked={form.payment_method === 'MPESA'} onChange={() => update('payment_method', 'MPESA')} />
                    <span className="store-payment-icon"><Icon name="card" size={20} /></span>
                    <div><strong>M-Pesa</strong><small>Paybill / Till or mobile transfer</small></div>
                  </label>
                  <label className={`store-payment-option ${form.payment_method === 'CASH_ON_DELIVERY' ? 'selected' : ''}`}>
                    <input type="radio" name="payment_method" value="CASH_ON_DELIVERY" checked={form.payment_method === 'CASH_ON_DELIVERY'} onChange={() => update('payment_method', 'CASH_ON_DELIVERY')} />
                    <span className="store-payment-icon"><Icon name="truck" size={20} /></span>
                    <div><strong>Cash on delivery</strong><small>Pay when your order arrives</small></div>
                  </label>
                </div>

                {form.payment_method === 'MPESA' && (
                  <div className="store-mpesa-box">
                    <strong>M-Pesa details</strong>
                    {(paybill || till) ? (
                      <div className="store-mpesa-numbers">
                        {paybill && <span>Paybill: <b>{paybill}</b></span>}
                        {till && <span>Till: <b>{till}</b></span>}
                      </div>
                    ) : (
                      <p>We will share our M-Pesa payment details with your order confirmation.</p>
                    )}
                    <small>Use your order number as the reference, or enter your transaction code below if you have already paid.</small>
                    <label className="store-field">
                      <span>M-Pesa reference (optional)</span>
                      <input maxLength={100} value={form.payment_reference} onChange={(e) => update('payment_reference', e.target.value)} placeholder="Transaction code" />
                    </label>
                  </div>
                )}
              </section>
            </div>

            <aside className="store-checkout-review">
              <div className="store-panel">
                <h2>Your order</h2>
                <table className="store-review-table">
                  <thead><tr><th>Product</th><th>Subtotal</th></tr></thead>
                  <tbody>
                    {cart.map((line) => (
                      <tr key={line.key}>
                        <td>
                          <strong>{line.product_name}</strong>
                          {line.portion_name && <small> · {line.portion_name}</small>}
                          <small className="store-muted"> × {line.quantity}</small>
                        </td>
                        <td>{formatMoney(line.unit_price * line.quantity, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="store-order-summary">
                  <div><span>Subtotal</span><span>{formatMoney(subtotal, currency)}</span></div>
                  <div><span>Delivery</span><span>{fee > 0 ? formatMoney(fee, currency) : 'Free'}</span></div>
                  <div className="store-summary-total"><span>Total</span><strong>{formatMoney(total, currency)}</strong></div>
                </div>
                {error && <div className="store-error" role="alert">{error}</div>}
                <button type="submit" className="store-primary-btn store-submit-btn" disabled={submitting}>
                  {submitting ? 'Placing order…' : `Place order · ${formatMoney(total, currency)}`}
                </button>
                <button type="button" className="store-text-btn store-checkout-back" onClick={() => navigate('/store/cart')}>
                  <Icon name="left" size={15} /> Return to cart
                </button>
              </div>
              <div className="store-checkout-assurance">
                <span><Icon name="shield" size={15} /> Secure order confirmation</span>
                <span><Icon name="whatsapp" size={15} /> WhatsApp updates &amp; support</span>
              </div>
            </aside>
          </form>
        )}
      </div>
    </>
  );
}
