import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCatalog, placeOrder, whatsappUrl } from './api.js';
import { getSliderSet, getTheme } from './themes.js';
import { Icon } from './components/Icons.jsx';
import HeroSlider from './components/HeroSlider.jsx';
import ProductCard from './components/ProductCard.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import TrackOrder from './components/TrackOrder.jsx';

const CART_KEY = 'elyte_store_cart';
const EMPTY_FORM = {
  customer_name: '', customer_phone: '', customer_address: '',
  notes: '', payment_method: 'MPESA', payment_reference: ''
};

function parseRoute(pathname) {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  const match = /\/track\/([^/]+)$/.exec(clean);
  if (match) {
    try { return { view: 'track', orderNo: decodeURIComponent(match[1]) }; }
    catch { return { view: 'home' }; }
  }
  return { view: 'home' };
}

function loadCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export default function App() {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const [store, setStore] = useState({});
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [query, setQuery] = useState('');

  const [cart, setCart] = useState(loadCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [step, setStep] = useState('cart');
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [trackPrompt, setTrackPrompt] = useState(false);
  const [trackInput, setTrackInput] = useState('');

  const navigate = useCallback((to) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', url.pathname + url.search);
    setRoute(parseRoute(url.pathname));
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadCatalog = useCallback(() => {
    let active = true;
    setCatalogLoading(true);
    setCatalogError('');
    getCatalog()
      .then((result) => {
        if (!active) return;
        setStore(result.store || {});
        setCategories(result.categories || []);
        setProducts(result.products || []);
      })
      .catch((err) => { if (active) setCatalogError(err.message); })
      .finally(() => { if (active) setCatalogLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => loadCatalog(), [loadCatalog]);

  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ }
  }, [cart]);

  const theme = useMemo(() => getTheme(store.theme), [store.theme]);
  const slides = useMemo(
    () => getSliderSet(store.slider_style, store.business_type),
    [store.slider_style, store.business_type]
  );
  const currency = store.currency_symbol || 'KSh';
  const businessName = store.business_name || 'Online Store';
  const waLink = whatsappUrl(
    store.whatsapp_number || store.phone,
    `Hello ${businessName}, I have a question about ordering online.`
  );

  const themeVars = {
    '--st-primary': theme.primary,
    '--st-primary-dark': theme.primaryDark,
    '--st-accent': theme.accent,
    '--st-bg': theme.background,
    '--st-surface': theme.surface,
    '--st-text': theme.text,
    '--st-muted': theme.muted,
    '--st-border': theme.border,
    '--st-hero-from': theme.heroFrom,
    '--st-hero-to': theme.heroTo,
    '--st-font-heading': theme.fontHeading,
    '--st-font-body': theme.fontBody,
    '--st-heading-transform': theme.headingTransform,
    '--st-radius': theme.cardRadius
  };

  useEffect(() => {
    document.title = `${businessName} · Online Store`;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.primary);
  }, [businessName, theme.primary]);

  const addToCart = (item) => {
    setCart((current) => {
      const existing = current.find((line) => line.key === item.key);
      if (existing) {
        return current.map((line) => line.key === item.key
          ? { ...line, quantity: Math.round((line.quantity + item.quantity) * 100) / 100 }
          : line);
      }
      return [...current, item];
    });
  };

  const updateQty = (key, delta) => {
    setCart((current) => current
      .map((line) => line.key === key ? { ...line, quantity: Math.round((line.quantity + delta) * 100) / 100 } : line)
      .filter((line) => line.quantity > 0));
  };

  const removeLine = (key) => setCart((current) => current.filter((line) => line.key !== key));

  const openCart = () => {
    setCheckoutError('');
    setStep('cart');
    setCartOpen(true);
  };

  const closeCart = () => {
    setCartOpen(false);
    setStep('cart');
    setConfirmation(null);
    setCheckoutError('');
  };

  const submitOrder = async () => {
    setCheckoutError('');
    setSubmitting(true);
    try {
      const response = await placeOrder({
        customer_name: form.customer_name.trim(),
        customer_phone: form.customer_phone.trim(),
        customer_address: form.customer_address.trim(),
        notes: form.notes.trim(),
        payment_method: form.payment_method,
        payment_reference: form.payment_reference.trim(),
        items: cart.map((line) => ({
          product_id: line.product_id,
          quantity: line.quantity,
          ...(line.portion_name ? { portion_name: line.portion_name } : {})
        }))
      });
      setConfirmation(response);
      setStep('confirmed');
      setCart([]);
      setForm(EMPTY_FORM);
      loadCatalog();
    } catch (err) {
      setCheckoutError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryId !== 'all' && String(product.category_id) !== String(categoryId)) return false;
      if (!term) return true;
      return [product.name, product.category_name, product.description, product.sku]
        .some((field) => String(field || '').toLowerCase().includes(term));
    });
  }, [products, categoryId, query]);

  const cartCount = cart.reduce((sum, line) => sum + Number(line.quantity), 0);

  return (
    <div className="store-app" style={themeVars} data-theme={theme.id}>
      <header className="store-header">
        <div className="store-header-top">
          <button type="button" className="store-brand" onClick={() => navigate('/store')}>
            {store.logo_url ? (
              <img className="store-logo" src={store.logo_url} alt={businessName} />
            ) : (
              <span className="store-logo-fallback">{businessName.charAt(0).toUpperCase()}</span>
            )}
            <span className="store-brand-text">
              <strong>{businessName}</strong>
              {store.tagline && <small>{store.tagline}</small>}
            </span>
          </button>
          <div className="store-header-actions">
            <button type="button" className="store-header-link" onClick={() => { setTrackInput(''); setTrackPrompt(true); }}>
              <Icon name="package" size={16} /> Track order
            </button>
            {waLink && (
              <a className="store-wa-header" href={waLink} target="_blank" rel="noreferrer">
                <Icon name="whatsapp" size={16} /> WhatsApp
              </a>
            )}
            <button type="button" className="store-cart-btn" onClick={openCart}>
              <Icon name="cart" size={18} /> <span>Cart</span>
              {cartCount > 0 && <em className="store-cart-count">{cartCount}</em>}
            </button>
          </div>
        </div>
        {(store.address || store.phone) && (
          <div className="store-contact-bar">
            {store.address && <span><Icon name="pin" size={14} /> {store.address}</span>}
            {store.phone && (
              <a href={`tel:${store.phone.replace(/\s/g, '')}`}><Icon name="phone" size={14} /> {store.phone}</a>
            )}
          </div>
        )}
      </header>

      {route.view === 'track' ? (
        <main className="store-main">
          <TrackOrder orderNo={route.orderNo} onNavigate={navigate} storeInfo={store} />
        </main>
      ) : (
        <main className="store-main">
          <HeroSlider slides={slides} onExplore={() => {
            document.getElementById('store-catalog')?.scrollIntoView({ behavior: 'smooth' });
          }} />

          {store.about && (
            <section className="store-about-strip">
              <div>
                <span className="store-eyebrow">About us</span>
                <p>{store.about}</p>
              </div>
            </section>
          )}

          {catalogLoading ? (
            <div className="store-panel store-loading"><Icon name="clock" size={26} /><p>Loading our catalogue…</p></div>
          ) : catalogError ? (
            <div className="store-panel store-loading">
              <h2>Unable to load the catalogue</h2>
              <p>{catalogError}</p>
              <button type="button" className="store-primary-btn" onClick={loadCatalog}>Try again</button>
            </div>
          ) : (
            <section id="store-catalog" className="store-catalog">
              <div className="store-catalog-head">
                <div>
                  <span className="store-eyebrow">Our catalogue</span>
                  <h2>Browse &amp; order</h2>
                  <p>{filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'} available right now</p>
                </div>
                <label className="store-search">
                  <Icon name="search" size={17} />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search products…"
                    aria-label="Search products"
                  />
                </label>
              </div>

              <div className="store-category-chips" role="group" aria-label="Filter by category">
                <button type="button" className={`store-chip ${categoryId === 'all' ? 'active' : ''}`} onClick={() => setCategoryId('all')}>
                  All <span>{products.length}</span>
                </button>
                {categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className={`store-chip ${String(categoryId) === String(category.id) ? 'active' : ''}`}
                    onClick={() => setCategoryId(category.id)}
                  >
                    {category.name} <span>{category.product_count}</span>
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="store-panel store-loading">
                  <Icon name="search" size={28} />
                  <h3>No products found</h3>
                  <p>Try a different search term or category.</p>
                  <button type="button" className="store-ghost-btn" onClick={() => { setQuery(''); setCategoryId('all'); }}>Clear filters</button>
                </div>
              ) : (
                <div className="store-product-grid">
                  {filteredProducts.map((product) => (
                    <ProductCard key={product.id} product={product} currency={currency} onAdd={addToCart} />
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      )}

      <footer className="store-footer">
        <div>
          <strong>{businessName}</strong>
          {store.tagline && <p>{store.tagline}</p>}
          <div className="store-footer-meta">
            {store.address && <span><Icon name="pin" size={14} /> {store.address}</span>}
            {store.phone && <span><Icon name="phone" size={14} /> {store.phone}</span>}
            {waLink && <a href={waLink} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={14} /> WhatsApp us</a>}
          </div>
        </div>
        <small>Powered by ElytePOS</small>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={closeCart}
        items={cart}
        onQty={updateQty}
        onRemove={removeLine}
        currency={currency}
        store={store}
        step={step}
        setStep={setStep}
        form={form}
        setForm={setForm}
        submitting={submitting}
        error={checkoutError}
        confirmation={confirmation}
        onSubmitOrder={submitOrder}
        onTrackOrder={(orderNo) => { closeCart(); navigate(`/store/track/${encodeURIComponent(orderNo)}`); }}
      />

      {trackPrompt && (
        <div className="store-drawer-overlay store-track-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setTrackPrompt(false); }}>
          <form
            className="store-track-prompt"
            onSubmit={(event) => {
              event.preventDefault();
              const value = trackInput.trim();
              if (!value) return;
              setTrackPrompt(false);
              navigate(`/store/track/${encodeURIComponent(value)}`);
            }}
          >
            <button type="button" className="store-icon-btn store-prompt-close" onClick={() => setTrackPrompt(false)} aria-label="Close">
              <Icon name="close" size={18} />
            </button>
            <Icon name="package" size={30} />
            <h2>Track your order</h2>
            <p>Enter the order number from your confirmation message.</p>
            <input
              autoFocus
              value={trackInput}
              onChange={(event) => setTrackInput(event.target.value)}
              placeholder="e.g. WEB-20261229-0001"
              aria-label="Order number"
            />
            <button type="submit" className="store-primary-btn store-submit-btn">
              View order <Icon name="arrow" size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
