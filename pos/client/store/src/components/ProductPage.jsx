import { useEffect, useMemo, useState } from 'react';
import { formatMoney, getProduct } from '../api.js';
import { isSaleProduct, portionPrice, productPortions, safeNumber } from '../utils.js';
import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import ProductCard from './ProductCard.jsx';
import { EmptyState, QtyStepper, SectionHeading } from './Ui.jsx';

function galleryFor(product, detail) {
  const raw = [
    product?.image_url,
    ...(Array.isArray(detail?.gallery) ? detail.gallery : []),
    ...(Array.isArray(detail?.images) ? detail.images : []),
    ...(Array.isArray(product?.gallery) ? product.gallery : []),
    ...(Array.isArray(product?.images) ? product.images : [])
  ];
  const cleaned = raw.filter((item) => typeof item === 'string' && item.trim());
  return [...new Set(cleaned)];
}

export default function ProductPage({
  productId, products, categories, store, currency, catalogLoading,
  navigate, onAdd, wishlist, onToggleWishlist
}) {
  const catalogProduct = useMemo(
    () => products.find((item) => String(item.id) === String(productId)) || null,
    [products, productId]
  );
  const [detail, setDetail] = useState(null);
  const [portionName, setPortionName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  /* Defensive enrichment: falls back cleanly to the catalog if the optional endpoint is unavailable. */
  useEffect(() => {
    let active = true;
    if (!catalogProduct) { setDetail(null); return () => { active = false; }; }
    getProduct(productId)
      .then((result) => {
        if (!active || !result || typeof result !== 'object') return;
        const enriched = result.product || result.data?.product || result.data || result;
        if (enriched && String(enriched.id || enriched.product_id || '') === String(productId)) setDetail(enriched);
      })
      .catch(() => { if (active) setDetail(null); });
    return () => { active = false; };
  }, [productId, catalogProduct]);

  useEffect(() => {
    setPortionName('');
    setQuantity(1);
    setActiveImage(0);
    setImageFailed(false);
    setDetail(null);
  }, [productId]);

  const product = useMemo(() => {
    if (!catalogProduct) return null;
    return detail ? { ...catalogProduct, ...detail } : catalogProduct;
  }, [catalogProduct, detail]);

  const portions = productPortions(product);
  const selectedPortion = portions.length
    ? portions.find((option) => option.name === portionName) || portions[0]
    : null;
  const unitPrice = selectedPortion
    ? portionPrice(product, selectedPortion)
    : Math.round(safeNumber(product?.selling_price) * 100) / 100;
  const stock = Math.max(0, Math.floor(safeNumber(product?.stock_quantity, 0)));
  const gallery = galleryFor(product, detail);
  const wishlisted = product ? wishlist.includes(String(product.id)) : false;
  const deliveryFee = Math.max(0, safeNumber(store?.delivery_fee));

  const related = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter((item) => String(item.id) !== String(product.id)
      && String(item.category_id) === String(product.category_id));
    const others = products.filter((item) => String(item.id) !== String(product.id)
      && String(item.category_id) !== String(product.category_id));
    return [...sameCategory, ...others].slice(0, 4);
  }, [products, product]);

  if (catalogLoading && !catalogProduct) {
    return (
      <div className="store-container store-product-page">
        <div className="store-skeleton-detail"><div className="store-skeleton-media" /><div><div className="store-skeleton-line" /><div className="store-skeleton-line short" /><div className="store-skeleton-line medium" /></div></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="store-container store-product-page">
        <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'Shop', to: '/store/shop' }, { label: 'Product not found' }]} navigate={navigate} />
        <EmptyState
          icon="package"
          title="Product not found"
          text="This item may have sold out or been removed from our catalogue."
          actionLabel="Back to shop"
          onAction={() => navigate('/store/shop')}
        />
      </div>
    );
  }

  const categoryLink = `/store/shop?category=${encodeURIComponent(product.category_id || '')}`;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/store' },
          { label: 'Shop', to: '/store/shop' },
          { label: product.category_name || 'Category', to: categoryLink },
          { label: product.name }
        ]}
        navigate={navigate}
      />

      <div className="store-container store-product-page">
        <div className="store-product-detail">
          <div className="store-gallery">
            <div className="store-gallery-main">
              {gallery.length && !imageFailed ? (
                <img
                  src={gallery[Math.min(activeImage, gallery.length - 1)]}
                  alt={product.name}
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <div className="store-gallery-placeholder">
                  <span>{String(product.name || '?').charAt(0).toUpperCase()}</span>
                  <small>{product.category_name}</small>
                </div>
              )}
              <div className="store-gallery-badges">
                {isSaleProduct(product) && <span className="store-badge-tag sale">Sale</span>}
                {stock > 5
                  ? <span className="store-badge-tag ok">In stock</span>
                  : stock > 0
                    ? <span className="store-badge-tag low">Only {stock} left</span>
                    : <span className="store-badge-tag out">Out of stock</span>}
              </div>
            </div>
            <div className="store-gallery-thumbs" role="group" aria-label="Product images">
              {(gallery.length ? gallery : [null]).map((src, index) => (
                <button
                  type="button"
                  key={src || index}
                  className={`store-gallery-thumb ${activeImage === index ? 'active' : ''}`}
                  onClick={() => { setActiveImage(index); setImageFailed(false); }}
                  aria-label={`View image ${index + 1}`}
                  aria-pressed={activeImage === index}
                >
                  {src ? <img src={src} alt="" /> : <span>{String(product.name || '?').charAt(0).toUpperCase()}</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="store-product-info">
            <span className="store-product-category">{product.category_name || 'General'}</span>
            <h1>{product.name}</h1>
            <div className="store-product-meta-row">
              {product.sku && <span className="store-mono">SKU: {product.sku}</span>}
              <span className="store-stock-note">
                <Icon name="check-circle" size={14} /> {stock > 0 ? `${stock} in stock` : 'Currently unavailable'}
              </span>
            </div>

            <div className="store-product-pricing">
              <strong>{formatMoney(unitPrice, currency)}</strong>
              {selectedPortion && <small>per {selectedPortion.name.toLowerCase()}</small>}
            </div>

            {product.description && (
              <p className="store-product-lead">{product.description}</p>
            )}

            {portions.length > 0 && (
              <div className="store-portion-picker">
                <span className="store-field-label">Choose portion</span>
                <div className="store-portion-options" role="radiogroup" aria-label="Choose portion">
                  {portions.map((option) => {
                    const active = selectedPortion && option.name === selectedPortion.name;
                    return (
                      <button
                        type="button"
                        key={option.name}
                        role="radio"
                        aria-checked={Boolean(active)}
                        className={`store-portion-option ${active ? 'active' : ''}`}
                        onClick={() => setPortionName(option.name)}
                      >
                        <strong>{option.name}</strong>
                        <small>{formatMoney(portionPrice(product, option), currency)}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="store-product-actions">
              <QtyStepper value={quantity} onChange={setQuantity} min={1} max={Math.max(1, stock)} />
              <button
                type="button"
                className="store-primary-btn store-add-to-cart"
                disabled={stock <= 0}
                onClick={() => onAdd(product, selectedPortion ? selectedPortion.name : '', quantity)}
              >
                <Icon name="cart" size={18} /> {stock > 0 ? 'Add to cart' : 'Out of stock'}
              </button>
              <button
                type="button"
                className={`store-wishlist-action ${wishlisted ? 'active' : ''}`}
                onClick={() => onToggleWishlist(product.id)}
                aria-pressed={wishlisted}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                title={wishlisted ? 'Saved to wishlist' : 'Save to wishlist'}
              >
                <Icon name="heart" size={19} filled={wishlisted} />
              </button>
            </div>

            <div className="store-product-details-grid">
              <div><span>Category</span><button type="button" onClick={() => navigate(categoryLink)}>{product.category_name}</button></div>
              <div><span>SKU</span><strong className="store-mono">{product.sku || '—'}</strong></div>
              <div><span>Delivery</span><strong>{deliveryFee > 0 ? `${formatMoney(deliveryFee, currency)} flat fee` : 'Free local delivery'}</strong></div>
              <div><span>Payments</span><strong>M-Pesa &amp; cash on delivery</strong></div>
            </div>

            <div className="store-delivery-box">
              <Icon name="truck" size={20} />
              <div>
                <strong>Delivery &amp; ordering</strong>
                <p>Order online and we will arrange local delivery to your address. Track your order from confirmation to delivery, or chat with us on WhatsApp for assistance.</p>
              </div>
            </div>
          </div>
        </div>

        <section className="store-section store-product-description">
          <SectionHeading eyebrow="Details" title="Product description" />
          <div className="store-panel">
            <p>{product.description || 'No detailed description is available for this item.'}</p>
            {portions.length > 0 && (
              <div className="store-portion-table">
                <h3>Available portions</h3>
                <ul>
                  {portions.map((option) => (
                    <li key={option.name}><span>{option.name}</span><strong>{formatMoney(portionPrice(product, option), currency)}</strong></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {related.length > 0 && (
          <section className="store-section">
            <SectionHeading eyebrow="You may also like" title="Related products" to={categoryLink} navigate={navigate} />
            <div className="store-product-grid">
              {related.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  currency={currency}
                  onAdd={onAdd}
                  onOpenProduct={(id) => navigate(`/store/product/${encodeURIComponent(id)}`)}
                  wishlist={wishlist}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
