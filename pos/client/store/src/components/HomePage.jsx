import { whatsappUrl } from '../api.js';
import { categoryGradient, categoryImage } from '../utils.js';
import { Icon } from './Icons.jsx';
import HeroSlider from './HeroSlider.jsx';
import ProductCard from './ProductCard.jsx';
import { EmptyState, SectionHeading, SkeletonGrid } from './Ui.jsx';

const TRUST = [
  { icon: 'truck', title: 'Fast local delivery', text: 'Straight from our shelves to your door' },
  { icon: 'card', title: 'M-Pesa payments', text: 'Paybill, till or cash on delivery' },
  { icon: 'whatsapp', title: 'WhatsApp support', text: 'Real help when you need it' },
  { icon: 'refresh', title: 'Live stock', text: 'Only available items are shown' }
];

export default function HomePage({
  store, businessName, currency, slides, categories, products,
  loading, error, onRetry, navigate, onAdd, wishlist, onToggleWishlist
}) {
  const waLink = whatsappUrl(
    store?.whatsapp_number || store?.phone,
    `Hello ${businessName}, I have a question about ordering online.`
  );
  const featured = products.slice(0, 8);
  const newest = products.length > 8
    ? [...products].reverse().slice(0, 4)
    : products.slice(0, 4);

  const cardProps = {
    currency,
    onAdd,
    onOpenProduct: (id) => navigate(`/store/product/${encodeURIComponent(id)}`),
    wishlist,
    onToggleWishlist
  };

  return (
    <>
      <HeroSlider slides={slides} onExplore={() => navigate('/store/shop')} />

      <section className="store-trust" aria-label="Why shop with us">
        <div className="store-container store-trust-grid">
          {TRUST.map((item) => (
            <div className="store-trust-item" key={item.title}>
              <span className="store-trust-icon"><Icon name={item.icon} size={20} /></span>
              <div>
                <strong>{item.title}</strong>
                <small>{item.text}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="store-container store-home-sections">
        {error ? (
          <EmptyState
            icon="refresh"
            title="Unable to load our catalogue"
            text={error}
            actionLabel="Try again"
            onAction={onRetry}
          />
        ) : (
          <>
            <section className="store-section">
              <SectionHeading
                eyebrow="Handpicked for you"
                title="Featured products"
                text="Popular favourites available right now, with live stock and clear pricing."
                to="/store/shop"
                navigate={navigate}
              />
              {loading ? <SkeletonGrid count={8} /> : featured.length ? (
                <div className="store-product-grid">
                  {featured.map((product) => <ProductCard key={product.id} product={product} {...cardProps} />)}
                </div>
              ) : (
                <EmptyState icon="package" title="No products listed yet" text="Check back soon as our shelves are being stocked." />
              )}
            </section>

            {categories.length > 0 && (
              <section className="store-section">
                <SectionHeading
                  eyebrow="Browse by aisle"
                  title="Shop categories"
                  text="Find exactly what you need from our curated collections."
                  to="/store/shop"
                  navigate={navigate}
                />
                <div className="store-category-tiles">
                  {categories.map((category, index) => (
                    <button
                      type="button"
                      key={category.id}
                      className="store-category-tile"
                      style={{ background: categoryGradient(index) }}
                      onClick={() => navigate(`/store/shop?category=${encodeURIComponent(category.id)}`)}
                    >
                      {(category.image_url || categoryImage(category.name)) && (
                        <img src={category.image_url || categoryImage(category.name)} alt="" className="store-category-tile-img" />
                      )}
                      <span className="store-category-tile-initial" aria-hidden="true">
                        {String(category.name || '?').charAt(0).toUpperCase()}
                      </span>
                      <span className="store-category-tile-copy">
                        <strong>{category.name}</strong>
                        <small>{category.product_count} product{category.product_count === 1 ? '' : 's'}</small>
                      </span>
                      <Icon name="arrow" size={17} className="store-category-tile-arrow" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="store-promo" aria-label="Store promotion">
              <div className="store-promo-inner">
                <span className="store-eyebrow">Simple, convenient checkout</span>
                <h2>Order in minutes. Pay your way.</h2>
                <p>
                  Add items to your basket, choose M-Pesa or cash on delivery, and follow your order
                  every step of the way — from confirmation to your doorstep.
                </p>
                <div className="store-promo-actions">
                  <button type="button" className="store-hero-cta" onClick={() => navigate('/store/shop')}>
                    Start shopping <Icon name="arrow" size={16} />
                  </button>
                  <button type="button" className="store-promo-link" onClick={() => navigate('/store/orders')}>
                    Track / view my orders <Icon name="right" size={15} />
                  </button>
                </div>
              </div>
              <div className="store-promo-art" aria-hidden="true">
                <div className="store-promo-badge"><Icon name="card" size={24} /><span>M-PESA</span></div>
                <div className="store-promo-badge"><Icon name="truck" size={24} /><span>DELIVERY</span></div>
                <div className="store-promo-badge"><Icon name="whatsapp" size={24} /><span>WHATSAPP</span></div>
              </div>
            </section>

            <section className="store-section">
              <SectionHeading
                eyebrow="Just arrived"
                title="Newest arrivals"
                text="Freshly stocked items added to our online shelves."
                to="/store/shop?sort=newest"
                navigate={navigate}
              />
              {loading ? <SkeletonGrid count={4} /> : newest.length ? (
                <div className="store-product-grid">
                  {newest.map((product) => <ProductCard key={product.id} product={product} {...cardProps} />)}
                </div>
              ) : null}
            </section>
          </>
        )}

        <section className="store-about-strip">
          <div className="store-about-copy">
            <span className="store-eyebrow">About {businessName}</span>
            <h2>Here for your everyday needs</h2>
            <p>{store?.about || `Welcome to ${businessName}. Browse our live catalogue, place an order online and enjoy convenient local delivery with M-Pesa or cash on delivery.`}</p>
            <button type="button" className="store-ghost-btn" onClick={() => navigate('/store/about')}>
              More about us <Icon name="arrow" size={15} />
            </button>
          </div>
          <div className="store-about-contact">
            <h3>Need a hand?</h3>
            {(store?.address || store?.phone || store?.email) && (
              <ul className="store-about-list">
                {store.address && <li><Icon name="pin" size={15} /> {store.address}</li>}
                {store.phone && <li><Icon name="phone" size={15} /> <a href={`tel:${String(store.phone).replace(/\s/g, '')}`}>{store.phone}</a></li>}
                {store.email && <li><Icon name="mail" size={15} /> <a href={`mailto:${store.email}`}>{store.email}</a></li>}
              </ul>
            )}
            {waLink && (
              <a className="store-wa-btn" href={waLink} target="_blank" rel="noreferrer">
                <Icon name="whatsapp" size={17} /> Chat on WhatsApp
              </a>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
