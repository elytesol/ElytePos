import { useState } from 'react';
import { formatMoney } from '../api.js';
import { isSaleProduct, portionPrice, productPortions, safeNumber } from '../utils.js';
import { Icon } from './Icons.jsx';

export default function ProductCard({
  product, currency, onAdd, onOpenProduct,
  wishlisted = false, onToggleWishlist, layout = 'grid'
}) {
  const portions = productPortions(product);
  const [portionIndex, setPortionIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  const portion = portions[portionIndex] || null;
  const unitPrice = portion
    ? portionPrice(product, portion)
    : Math.round(safeNumber(product?.selling_price) * 100) / 100;
  const stock = safeNumber(product?.stock_quantity, 0);
  const outOfStock = stock <= 0;
  const lowStock = stock > 0 && stock <= 5;
  const onSale = isSaleProduct(product);

  const open = () => onOpenProduct?.(product.id);
  const add = (event) => {
    event?.stopPropagation();
    if (outOfStock) return;
    onAdd(product, portion ? portion.name : '', 1);
  };

  return (
    <article className={`store-product-card store-product-card-${layout}`}>
      <div className="store-product-media">
        <button type="button" className="store-product-media-open" onClick={open} aria-label={`View ${product.name}`}>
          {product.image_url && !imageFailed ? (
            <img src={product.image_url} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />
          ) : (
            <div className="store-product-placeholder">
              <span>{String(product.name || '?').charAt(0).toUpperCase()}</span>
              <small>{product.category_name}</small>
            </div>
          )}
        </button>
        <div className="store-product-badges">
          {onSale && <span className="store-badge-tag sale">Sale</span>}
          {outOfStock
            ? <span className="store-badge-tag out">Out of stock</span>
            : lowStock
              ? <span className="store-badge-tag low">Only {stock} left</span>
              : <span className="store-badge-tag ok">In stock</span>}
        </div>
        {onToggleWishlist && (
          <button
            type="button"
            className={`store-wishlist-btn ${wishlisted ? 'active' : ''}`}
            onClick={(event) => { event.stopPropagation(); onToggleWishlist(product.id); }}
            aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            aria-pressed={wishlisted}
            title={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Icon name="heart" size={17} filled={wishlisted} />
          </button>
        )}
        {!outOfStock && (
          <button type="button" className="store-quick-add" onClick={add}>
            <Icon name="cart" size={15} /> Quick add
          </button>
        )}
      </div>

      <div className="store-product-body">
        <span className="store-product-category">{product.category_name || 'General'}</span>
        <h3 className="store-product-name" title={product.name}>
          <button type="button" onClick={open}>{product.name}</button>
        </h3>
        {product.description && <p className="store-product-description">{product.description}</p>}

        {portions.length > 0 && (
          <label className="store-portion-field">
            <span>Portion</span>
            <select value={portionIndex} onChange={(event) => setPortionIndex(Number(event.target.value))}>
              {portions.map((option, idx) => (
                <option key={`${option.name}-${idx}`} value={idx}>
                  {option.name} — {formatMoney(portionPrice(product, option), currency)}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="store-product-bottom">
          <div className="store-product-price-wrap">
            <strong className="store-product-price">{formatMoney(unitPrice, currency)}</strong>
            {portions.length > 0
              ? <small>per {portion ? portion.name.toLowerCase() : product.unit}</small>
              : product.unit ? <small>per {product.unit}</small> : null}
          </div>
          <button
            type="button"
            className="store-add-btn"
            onClick={add}
            disabled={outOfStock}
            aria-label={`Add ${product.name} to cart`}
          >
            <Icon name={outOfStock ? 'close' : 'plus'} size={15} /> {outOfStock ? 'Sold out' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
}
