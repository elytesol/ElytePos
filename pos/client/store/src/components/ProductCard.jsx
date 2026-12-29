import { useState } from 'react';
import { formatMoney } from '../api.js';
import { Icon } from './Icons.jsx';

export default function ProductCard({ product, currency, onAdd }) {
  const portions = Array.isArray(product.portions) ? product.portions : [];
  const [portionIndex, setPortionIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  const portion = portions[portionIndex] || null;
  const unitPrice = portion
    ? (portion.price !== null && portion.price !== undefined ? Number(portion.price) : Number(product.selling_price || 0) * Number(portion.multiplier || 1))
    : Number(product.selling_price || 0);
  const stock = Number(product.stock_quantity) || 0;
  const portionPrice = (option) => (
    option.price !== null && option.price !== undefined
      ? Number(option.price)
      : Number(product.selling_price || 0) * Number(option.multiplier || 1)
  );

  const add = () => onAdd({
    key: `${product.id}|${portion ? portion.name : ''}`,
    product_id: product.id,
    product_name: product.name,
    portion_name: portion ? portion.name : '',
    unit_price: Math.round(unitPrice * 100) / 100,
    quantity: 1,
    image_url: product.image_url || '',
    category_name: product.category_name || 'General'
  });

  return (
    <article className="store-product-card">
      <div className="store-product-media">
        {product.image_url && !imageFailed ? (
          <img src={product.image_url} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />
        ) : (
          <div className="store-product-placeholder">
            <span>{String(product.name || '?').charAt(0).toUpperCase()}</span>
            <small>{product.category_name}</small>
          </div>
        )}
        <span className={`store-stock-badge ${stock <= 5 ? 'low' : ''}`}>
          {stock <= 5 ? `Only ${stock} left` : 'In stock'}
        </span>
      </div>
      <div className="store-product-body">
        <span className="store-product-category">{product.category_name}</span>
        <h3 className="store-product-name" title={product.name}>{product.name}</h3>
        {product.description && <p className="store-product-description">{product.description}</p>}
        <div className="store-product-bottom">
          <div className="store-product-price-wrap">
            <strong className="store-product-price">{formatMoney(unitPrice, currency)}</strong>
            {product.is_portioned && <small>per {portion ? portion.name.toLowerCase() : product.unit}</small>}
          </div>
          <button type="button" className="store-add-btn" onClick={add} aria-label={`Add ${product.name} to cart`}>
            <Icon name="plus" size={16} /> Add
          </button>
        </div>
        {portions.length > 0 && (
          <label className="store-portion-field">
            <span>Portion</span>
            <select value={portionIndex} onChange={(event) => setPortionIndex(Number(event.target.value))}>
              {portions.map((option, idx) => (
                <option key={option.name + idx} value={idx}>
                  {option.name} — {formatMoney(portionPrice(option), currency)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </article>
  );
}
