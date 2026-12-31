import { useEffect } from 'react';
import { formatMoney } from '../api.js';
import { cartCount, cartSubtotal, cartTotal, deliveryFee } from '../utils.js';
import { Icon } from './Icons.jsx';

export default function CartDrawer({ open, onClose, items, onQty, onRemove, currency, store, navigate }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const count = cartCount(items);
  const subtotal = cartSubtotal(items);
  const fee = deliveryFee(store);
  const total = cartTotal(items, store);

  const go = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="store-drawer-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="store-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart">
        <div className="store-drawer-header">
          <div>
            <span className="store-eyebrow">Your basket</span>
            <h2>Shopping cart</h2>
            <p>{count ? `${count} item${count === 1 ? '' : 's'} selected` : 'No items yet'}</p>
          </div>
          <button type="button" className="store-icon-btn" onClick={onClose} aria-label="Close cart">
            <Icon name="close" size={19} />
          </button>
        </div>

        <div className="store-drawer-body">
          {items.length === 0 ? (
            <div className="store-cart-empty">
              <span className="store-empty-icon"><Icon name="cart" size={32} /></span>
              <h3>Your cart is empty</h3>
              <p>Browse our catalogue and add something you love.</p>
              <button type="button" className="store-primary-btn" onClick={() => go('/store/shop')}>Browse products</button>
            </div>
          ) : (
            <div className="store-cart-lines">
              {items.map((item) => (
                <div className="store-cart-line" key={item.key}>
                  <button
                    type="button"
                    className="store-cart-thumb"
                    onClick={() => go(`/store/product/${encodeURIComponent(item.product_id)}`)}
                    aria-label={`View ${item.product_name}`}
                  >
                    {item.image_url
                      ? <img src={item.image_url} alt={item.product_name} />
                      : <span>{String(item.product_name || '?').charAt(0).toUpperCase()}</span>}
                  </button>
                  <div className="store-cart-line-body">
                    <strong>{item.product_name}</strong>
                    {item.portion_name && <small>Portion: {item.portion_name}</small>}
                    <small className="store-muted">{formatMoney(item.unit_price, currency)} each</small>
                    <div className="store-cart-line-controls">
                      <div className="store-qty">
                        <button type="button" onClick={() => onQty(item.key, -1)} aria-label="Decrease quantity"><Icon name="minus" size={14} /></button>
                        <span>{item.quantity}</span>
                        <button type="button" onClick={() => onQty(item.key, 1)} aria-label="Increase quantity"><Icon name="plus" size={14} /></button>
                      </div>
                      <strong className="store-line-total">{formatMoney(item.unit_price * item.quantity, currency)}</strong>
                      <button type="button" className="store-icon-btn" onClick={() => onRemove(item.key)} aria-label={`Remove ${item.product_name}`}>
                        <Icon name="trash" size={15} />
                      </button>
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
              <div><span>Delivery</span><span>{fee > 0 ? formatMoney(fee, currency) : 'Free'}</span></div>
              <div className="store-summary-total"><span>Total</span><strong>{formatMoney(total, currency)}</strong></div>
            </div>
            <button type="button" className="store-primary-btn store-submit-btn" onClick={() => go('/store/checkout')}>
              Proceed to checkout <Icon name="arrow" size={16} />
            </button>
            <button type="button" className="store-ghost-btn store-submit-btn" onClick={() => go('/store/cart')}>
              View full cart
            </button>
            <small className="store-muted store-drawer-note">M-Pesa &amp; cash on delivery accepted</small>
          </div>
        )}
      </aside>
    </div>
  );
}
