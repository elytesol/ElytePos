import { formatMoney, whatsappUrl } from '../api.js';
import { Icon } from './Icons.jsx';

export default function CartDrawer({
  open, onClose, items, onQty, onRemove, currency, store,
  step, setStep, form, setForm, submitting, error, confirmation,
  onSubmitOrder, onTrackOrder
}) {
  if (!open) return null;

  const subtotal = Math.round(items.reduce((sum, item) => sum + Number(item.unit_price) * Number(item.quantity), 0) * 100) / 100;
  const deliveryFee = Math.round((Number(store?.delivery_fee) || 0) * 100) / 100;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;
  const paybill = store?.mpesa_paybill || '';
  const till = store?.mpesa_till || '';
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const waLink = confirmation && store?.whatsapp_number
    ? whatsappUrl(store.whatsapp_number, `Hello, I just placed order ${confirmation.order_no}.`)
    : '';

  return (
    <div className="store-drawer-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="store-drawer" role="dialog" aria-modal="true" aria-label="Your order">
        <div className="store-drawer-header">
          <div>
            <h2>{step === 'confirmed' ? 'Order confirmed' : step === 'checkout' ? 'Checkout' : 'Your cart'}</h2>
            <p>{step === 'confirmed' ? 'We have received your order' : `${items.reduce((sum, item) => sum + Number(item.quantity), 0)} item(s) selected`}</p>
          </div>
          <button type="button" className="store-icon-btn" onClick={onClose} aria-label="Close cart">
            <Icon name="close" size={19} />
          </button>
        </div>

        {step === 'confirmed' && confirmation ? (
          <div className="store-drawer-body store-confirmation">
            <div className="store-success-mark"><Icon name="check" size={28} /></div>
            <h3>Thank you, {confirmation.customer_name || 'friend'}!</h3>
            <p>Your order has been placed and we will be in touch shortly.</p>
            <div className="store-confirm-box">
              <span>Order number</span>
              <strong>{confirmation.order_no}</strong>
              <span>Total</span>
              <strong>{formatMoney(confirmation.total, currency)}</strong>
              <span>Payment</span>
              <strong>{confirmation.payment_method === 'MPESA' ? 'M-Pesa' : 'Cash on delivery'}</strong>
            </div>

            {confirmation.payment_method === 'MPESA' ? (
              <div className="store-payment-instructions">
                <strong>M-Pesa payment instructions</strong>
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
                <strong>Cash on delivery</strong>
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
              <button type="button" className="store-text-btn" onClick={onClose}>Continue shopping</button>
            </div>
          </div>
        ) : step === 'checkout' ? (
          <form className="store-drawer-body store-checkout" onSubmit={(event) => { event.preventDefault(); onSubmitOrder(); }}>
            <button type="button" className="store-text-btn store-back-btn" onClick={() => setStep('cart')}>
              <Icon name="left" size={15} /> Back to cart
            </button>

            <label className="store-field">
              <span>Full name *</span>
              <input required value={form.customer_name} onChange={(e) => update('customer_name', e.target.value)} placeholder="Your name" />
            </label>
            <label className="store-field">
              <span>Phone number *</span>
              <input required type="tel" value={form.customer_phone} onChange={(e) => update('customer_phone', e.target.value)} placeholder="07XX XXX XXX" />
            </label>
            <label className="store-field">
              <span>Delivery address *</span>
              <input required value={form.customer_address} onChange={(e) => update('customer_address', e.target.value)} placeholder="Street, estate, landmark" />
            </label>
            <label className="store-field">
              <span>Notes (optional)</span>
              <textarea rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Delivery instructions or special requests" />
            </label>

            <div className="store-field">
              <span>Payment method *</span>
              <div className="store-payment-options">
                <label className={`store-payment-option ${form.payment_method === 'MPESA' ? 'selected' : ''}`}>
                  <input type="radio" name="payment_method" value="MPESA" checked={form.payment_method === 'MPESA'} onChange={() => update('payment_method', 'MPESA')} />
                  <div><strong>M-Pesa</strong><small>Paybill / Till or mobile transfer</small></div>
                </label>
                <label className={`store-payment-option ${form.payment_method === 'CASH_ON_DELIVERY' ? 'selected' : ''}`}>
                  <input type="radio" name="payment_method" value="CASH_ON_DELIVERY" checked={form.payment_method === 'CASH_ON_DELIVERY'} onChange={() => update('payment_method', 'CASH_ON_DELIVERY')} />
                  <div><strong>Cash on delivery</strong><small>Pay when your order arrives</small></div>
                </label>
              </div>
            </div>

            {form.payment_method === 'MPESA' && (
              <div className="store-mpesa-box">
                {(paybill || till) ? (
                  <>
                    <strong>M-Pesa details</strong>
                    {paybill && <p>Paybill: <b>{paybill}</b></p>}
                    {till && <p>Till: <b>{till}</b></p>}
                    <small>Use your order number as the reference, or enter your transaction code below if you have already paid.</small>
                  </>
                ) : (
                  <p>We will share our M-Pesa payment details with your order confirmation. You may enter your transaction reference below if you have already paid.</p>
                )}
                <label className="store-field">
                  <span>M-Pesa reference (optional)</span>
                  <input value={form.payment_reference} onChange={(e) => update('payment_reference', e.target.value)} placeholder="Transaction code" />
                </label>
              </div>
            )}

            {error && <div className="store-error" role="alert">{error}</div>}

            <div className="store-order-summary">
              <div><span>Subtotal</span><span>{formatMoney(subtotal, currency)}</span></div>
              <div><span>Delivery</span><span>{deliveryFee > 0 ? formatMoney(deliveryFee, currency) : 'Free'}</span></div>
              <div className="store-summary-total"><span>Total</span><strong>{formatMoney(total, currency)}</strong></div>
            </div>

            <button type="submit" className="store-primary-btn store-submit-btn" disabled={submitting || items.length === 0}>
              {submitting ? 'Placing order…' : `Place order · ${formatMoney(total, currency)}`}
            </button>
          </form>
        ) : (
          <>
            <div className="store-drawer-body">
              {items.length === 0 ? (
                <div className="store-cart-empty">
                  <Icon name="cart" size={34} />
                  <h3>Your cart is empty</h3>
                  <p>Add something from our catalogue to get started.</p>
                  <button type="button" className="store-primary-btn" onClick={onClose}>Browse products</button>
                </div>
              ) : (
                <div className="store-cart-lines">
                  {items.map((item) => (
                    <div className="store-cart-line" key={item.key}>
                      <div className="store-cart-thumb">
                        {item.image_url ? <img src={item.image_url} alt={item.product_name} /> : <span>{String(item.product_name || '?').charAt(0).toUpperCase()}</span>}
                      </div>
                      <div className="store-cart-line-body">
                        <strong>{item.product_name}</strong>
                        {item.portion_name && <small>{item.portion_name}</small>}
                        <small className="store-muted">{formatMoney(item.unit_price, currency)} each</small>
                        <div className="store-cart-line-controls">
                          <div className="store-qty">
                            <button type="button" onClick={() => onQty(item.key, -1)} aria-label="Decrease quantity"><Icon name="minus" size={14} /></button>
                            <span>{item.quantity}</span>
                            <button type="button" onClick={() => onQty(item.key, 1)} aria-label="Increase quantity"><Icon name="plus" size={14} /></button>
                          </div>
                          <strong className="store-line-total">{formatMoney(item.unit_price * item.quantity, currency)}</strong>
                          <button type="button" className="store-icon-btn" onClick={() => onRemove(item.key)} aria-label="Remove item"><Icon name="trash" size={15} /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {items.length > 0 && (
              <div className="store-drawer-footer">
                <div className="store-order-summary">
                  <div><span>Subtotal</span><span>{formatMoney(subtotal, currency)}</span></div>
                  <div><span>Delivery</span><span>{deliveryFee > 0 ? formatMoney(deliveryFee, currency) : 'Free'}</span></div>
                  <div className="store-summary-total"><span>Total</span><strong>{formatMoney(total, currency)}</strong></div>
                </div>
                <button type="button" className="store-primary-btn store-submit-btn" onClick={() => setStep('checkout')}>
                  Proceed to checkout <Icon name="arrow" size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
