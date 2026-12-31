import { formatMoney } from '../api.js';
import { cartSubtotal, cartTotal, deliveryFee, formatQty, safeNumber } from '../utils.js';
import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import { EmptyState, QtyStepper } from './Ui.jsx';

export default function CartPage({ cart, store, currency, navigate, onSetQty, onRemove }) {
  const subtotal = cartSubtotal(cart);
  const fee = deliveryFee(store);
  const total = cartTotal(cart, store);
  const count = cart.reduce((sum, line) => sum + safeNumber(line.quantity), 0);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'Cart' }]} navigate={navigate} />
      <div className="store-container store-inner-page">
        <div className="store-page-intro">
          <span className="store-eyebrow">Your basket</span>
          <h1>Shopping cart</h1>
          <p>{count ? `${formatQty(count)} item${count === 1 ? '' : 's'} in your cart` : 'Your cart is currently empty'}</p>
        </div>

        {cart.length === 0 ? (
          <EmptyState
            icon="cart"
            title="Your cart is empty"
            text="Browse our catalogue and add your favourite products to get started."
            actionLabel="Continue shopping"
            onAction={() => navigate('/store/shop')}
          />
        ) : (
          <div className="store-cart-layout">
            <div className="store-panel store-cart-table-wrap">
              <table className="store-cart-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Unit price</th>
                    <th>Quantity</th>
                    <th>Subtotal</th>
                    <th><span className="store-sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((line) => (
                    <tr key={line.key}>
                      <td>
                        <div className="store-cart-product">
                          <button
                            type="button"
                            className="store-cart-thumb"
                            onClick={() => navigate(`/store/product/${encodeURIComponent(line.product_id)}`)}
                            aria-label={`View ${line.product_name}`}
                          >
                            {line.image_url
                              ? <img src={line.image_url} alt={line.product_name} />
                              : <span>{String(line.product_name || '?').charAt(0).toUpperCase()}</span>}
                          </button>
                          <div>
                            <button
                              type="button"
                              className="store-cart-product-name"
                              onClick={() => navigate(`/store/product/${encodeURIComponent(line.product_id)}`)}
                            >
                              {line.product_name}
                            </button>
                            {line.portion_name && <small>Portion: {line.portion_name}</small>}
                            {line.sku && <small className="store-mono">SKU: {line.sku}</small>}
                          </div>
                        </div>
                      </td>
                      <td data-label="Unit price">{formatMoney(line.unit_price, currency)}</td>
                      <td data-label="Quantity">
                        <QtyStepper
                          value={line.quantity}
                          onChange={(value) => onSetQty(line.key, value)}
                          min={1}
                          max={line.stock_quantity ? Math.min(999, Math.max(1, line.stock_quantity)) : 999}
                        />
                      </td>
                      <td data-label="Subtotal"><strong>{formatMoney(line.unit_price * line.quantity, currency)}</strong></td>
                      <td>
                        <button type="button" className="store-icon-btn" onClick={() => onRemove(line.key)} aria-label={`Remove ${line.product_name}`}>
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <aside className="store-panel store-summary-card">
              <h2>Order summary</h2>
              <div className="store-order-summary">
                <div><span>Subtotal</span><span>{formatMoney(subtotal, currency)}</span></div>
                <div><span>Delivery fee</span><span>{fee > 0 ? formatMoney(fee, currency) : 'Free'}</span></div>
                <div className="store-summary-total"><span>Total</span><strong>{formatMoney(total, currency)}</strong></div>
              </div>
              <p className="store-summary-note">Pay via M-Pesa or cash on delivery. Final stock is confirmed when you place your order.</p>
              <button type="button" className="store-primary-btn store-submit-btn" onClick={() => navigate('/store/checkout')}>
                Proceed to checkout <Icon name="arrow" size={16} />
              </button>
              <button type="button" className="store-ghost-btn store-submit-btn" onClick={() => navigate('/store/shop')}>
                Continue shopping
              </button>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
