import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCatalog, placeOrder } from './api.js';
import { getSliderSet, getTheme } from './themes.js';
import {
  CART_KEY, WISHLIST_KEY, buildCartLine, cartCount, cartKey, cartSubtotal,
  clampQuantity, formatQty, loadJson, parseRoute, safeNumber, saveJson, storeUrl
} from './utils.js';
import { Icon } from './components/Icons.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Breadcrumbs from './components/Breadcrumbs.jsx';
import HomePage from './components/HomePage.jsx';
import ShopPage from './components/ShopPage.jsx';
import ProductPage from './components/ProductPage.jsx';
import CartPage from './components/CartPage.jsx';
import CheckoutPage from './components/CheckoutPage.jsx';
import OrdersPage from './components/OrdersPage.jsx';
import TrackOrder from './components/TrackOrder.jsx';
import AboutPage from './components/AboutPage.jsx';
import ContactPage from './components/ContactPage.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import ToastStack from './components/ToastStack.jsx';
import { EmptyState } from './components/Ui.jsx';

const EMPTY_FORM = {
  customer_name: '', customer_phone: '', customer_address: '',
  notes: '', payment_method: 'MPESA', payment_reference: ''
};

export default function App() {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname, window.location.search));
  const [store, setStore] = useState({});
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [cart, setCart] = useState(() => loadJson(CART_KEY, []));
  const [wishlist, setWishlist] = useState(() => loadJson(WISHLIST_KEY, []));
  const [cartOpen, setCartOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [trackPrompt, setTrackPrompt] = useState(false);
  const [trackInput, setTrackInput] = useState('');
  const toastId = useRef(0);

  const notify = useCallback((message, type = 'success') => {
    const id = ++toastId.current;
    setToasts((current) => [...current.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3400);
  }, []);

  const navigate = useCallback((to) => {
    const target = storeUrl(to);
    const url = new URL(target, window.location.origin);
    const nextRoute = parseRoute(url.pathname, url.search);
    window.history.pushState({}, '', url.pathname + url.search);
    setRoute(nextRoute);
    setCartOpen(false);
    setTrackPrompt(false);
    setCheckoutError('');
    if (nextRoute.path !== '/store/checkout') setConfirmation(null);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
      setCartOpen(false);
      setTrackPrompt(false);
    };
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

  useEffect(() => saveJson(CART_KEY, cart), [cart]);
  useEffect(() => saveJson(WISHLIST_KEY, wishlist), [wishlist]);

  const theme = useMemo(() => getTheme(store.theme), [store.theme]);
  const slides = useMemo(
    () => getSliderSet(store.slider_style, store.business_type),
    [store.slider_style, store.business_type]
  );
  const currency = store.currency_symbol || 'KSh';
  const businessName = store.business_name || 'Online Store';
  const cartItems = cart.filter((line) => line && line.product_id !== undefined && safeNumber(line.quantity) > 0);
  const totalCartCount = cartCount(cartItems);
  const cartSubtotalValue = cartSubtotal(cartItems);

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
    const pageTitles = {
      home: businessName,
      shop: `Shop · ${businessName}`,
      cart: `Cart · ${businessName}`,
      checkout: `Checkout · ${businessName}`,
      orders: `My orders · ${businessName}`,
      track: `Track order · ${businessName}`,
      about: `About us · ${businessName}`,
      contact: `Contact · ${businessName}`,
      notfound: `Page not found · ${businessName}`
    };
    document.title = `${pageTitles[route.view] || businessName} · Online Store`;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.primary);
  }, [businessName, route.view, theme.primary]);

  const addToCart = (product, portionName = '', quantity = 1) => {
    const wanted = clampQuantity(quantity, 999);
    const key = cartKey(product.id, portionName || '');
    const stock = product.stock_quantity !== undefined && product.stock_quantity !== null
      ? Math.max(0, Math.floor(safeNumber(product.stock_quantity, 0)))
      : null;
    const existing = cart.find((line) => line.key === key);
    const already = existing ? safeNumber(existing.quantity) : 0;

    if (stock !== null && stock > 0 && already >= stock) {
      notify(`Only ${stock} available for ${product.name}`, 'error');
      return;
    }
    const allowed = stock !== null && stock > 0 ? Math.min(wanted, stock - already) : wanted;
    if (allowed <= 0) return;

    const line = buildCartLine(product, portionName, already + allowed, stock);
    setCart((current) => {
      const found = current.some((item) => item.key === key);
      return found
        ? current.map((item) => item.key === key ? { ...item, ...line, quantity: safeNumber(item.quantity) + allowed } : item)
        : [...current, line];
    });
    if (allowed < wanted) notify(`Added the remaining ${formatQty(allowed)} of ${product.name}`, 'info');
    else notify(`${product.name} added to cart`);
  };

  const updateQty = (key, delta) => {
    const line = cart.find((item) => item.key === key);
    if (!line) return;
    const stock = line.stock_quantity ? Math.max(1, Math.floor(safeNumber(line.stock_quantity, 999))) : 999;
    const next = Math.round((safeNumber(line.quantity) + safeNumber(delta)) * 100) / 100;
    if (next <= 0) { removeLine(key); return; }
    const clamped = Math.min(9999, next);
    if (clamped > stock) notify(`Only ${stock} available for ${line.product_name}`, 'error');
    setCart((current) => current.map((item) => item.key === key
      ? { ...item, quantity: Math.min(stock, clamped) }
      : item));
  };

  const setCartQty = (key, value) => {
    const line = cart.find((item) => item.key === key);
    if (!line) return;
    const parsed = Math.round(safeNumber(value, 0));
    if (parsed <= 0) { removeLine(key); return; }
    const stock = line.stock_quantity ? Math.max(1, Math.floor(safeNumber(line.stock_quantity, 999))) : 999;
    if (parsed > stock) notify(`Only ${stock} available for ${line.product_name}`, 'error');
    setCart((current) => current.map((item) => item.key === key
      ? { ...item, quantity: Math.min(stock, Math.min(9999, parsed)) }
      : item));
  };

  const removeLine = (key) => {
    const removed = cart.find((line) => line.key === key);
    setCart((current) => current.filter((line) => line.key !== key));
    if (removed) notify(`${removed.product_name} removed from cart`, 'info');
  };

  const toggleWishlist = (id) => {
    const key = String(id);
    const exists = wishlist.includes(key);
    setWishlist((current) => exists ? current.filter((item) => item !== key) : [...current, key]);
    notify(exists ? 'Removed from wishlist' : 'Saved to wishlist', exists ? 'info' : 'success');
  };

  const submitOrder = async () => {
    setCheckoutError('');
    const name = form.customer_name.trim();
    const phone = form.customer_phone.trim();
    const address = form.customer_address.trim();
    const reference = form.payment_reference.trim().slice(0, 100);
    const method = form.payment_method === 'CASH_ON_DELIVERY' ? 'CASH_ON_DELIVERY' : 'MPESA';

    if (!name) { setCheckoutError('Please enter your name'); notify('Please enter your name', 'error'); return; }
    if (phone.replace(/\D/g, '').length < 9) {
      setCheckoutError('Please enter a valid phone number');
      notify('Please enter a valid phone number', 'error');
      return;
    }
    if (!address) { setCheckoutError('Please enter a delivery address'); notify('Please enter a delivery address', 'error'); return; }
    if (!cartItems.length) { setCheckoutError('Your cart is empty'); return; }

    setSubmitting(true);
    try {
      const response = await placeOrder({
        customer_name: name,
        customer_phone: phone,
        customer_address: address,
        notes: form.notes.trim().slice(0, 1000),
        payment_method: method,
        payment_reference: method === 'MPESA' ? reference : '',
        items: cartItems.map((line) => ({
          product_id: line.product_id,
          quantity: safeNumber(line.quantity),
          ...(line.portion_name ? { portion_name: line.portion_name } : {})
        }))
      });
      const confirmed = {
        ...response,
        customer_name: name,
        customer_phone: phone,
        payment_reference: method === 'MPESA' ? reference : ''
      };
      setConfirmation(confirmed);
      setCart([]);
      setForm(EMPTY_FORM);
      notify(`Order ${confirmed.order_no} placed successfully`);
      loadCatalog();
    } catch (err) {
      setCheckoutError(err.message);
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const trackPromptForm = (event) => {
    event.preventDefault();
    const value = trackInput.trim();
    if (!value) return;
    navigate(`/store/track/${encodeURIComponent(value)}`);
  };

  const shared = {
    store, businessName, currency, categories, products,
    catalogLoading, catalogError, onRetry: loadCatalog,
    navigate, onAdd: addToCart, wishlist, onToggleWishlist: toggleWishlist,
    onTrackPrompt: () => { setTrackInput(''); setTrackPrompt(true); }
  };

  return (
    <div className="store-app" style={themeVars} data-theme={theme.id}>
      <Header
        store={store}
        businessName={businessName}
        currency={currency}
        products={products}
        categories={categories}
        cartCount={totalCartCount}
        cartSubtotal={cartSubtotalValue}
        wishlistCount={wishlist.length}
        route={route}
        navigate={navigate}
        onOpenCart={() => setCartOpen(true)}
        onTrackPrompt={() => { setTrackInput(''); setTrackPrompt(true); }}
      />

      <main className="store-main">
        {route.view === 'home' && <HomePage {...shared} slides={slides} />}

        {route.view === 'shop' && (
          <ShopPage
            {...shared}
            route={route}
          />
        )}

        {route.view === 'product' && (
          <ProductPage
            {...shared}
            productId={route.productId}
          />
        )}

        {route.view === 'cart' && (
          <CartPage
            cart={cartItems}
            store={store}
            currency={currency}
            navigate={navigate}
            onQty={updateQty}
            onSetQty={setCartQty}
            onRemove={removeLine}
          />
        )}

        {route.view === 'checkout' && (
          <CheckoutPage
            cart={cartItems}
            store={store}
            businessName={businessName}
            currency={currency}
            form={form}
            setForm={setForm}
            submitting={submitting}
            error={checkoutError}
            confirmation={confirmation}
            onSubmitOrder={submitOrder}
            onTrackOrder={(orderNo) => navigate(`/store/track/${encodeURIComponent(orderNo)}`)}
            navigate={navigate}
          />
        )}

        {route.view === 'orders' && (
          <OrdersPage
            currency={currency}
            navigate={navigate}
            onTrackPrompt={() => { setTrackInput(''); setTrackPrompt(true); }}
          />
        )}

        {route.view === 'track' && (
          <TrackOrder
            orderNo={route.orderNo}
            onNavigate={navigate}
            storeInfo={store}
          />
        )}

        {route.view === 'about' && <AboutPage {...shared} />}
        {route.view === 'contact' && <ContactPage {...shared} />}

        {route.view === 'notfound' && (
          <div className="store-container store-inner-page">
            <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'Page not found' }]} navigate={navigate} />
            <EmptyState
              icon="store"
              title="We couldn't find that page"
              text="The link may have changed or the page no longer exists."
              actionLabel="Back to the shop"
              onAction={() => navigate('/store')}
            />
          </div>
        )}
      </main>

      <Footer {...shared} onTrackPrompt={() => { setTrackInput(''); setTrackPrompt(true); }} />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onQty={updateQty}
        onRemove={removeLine}
        currency={currency}
        store={store}
        navigate={navigate}
      />

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))} />

      {trackPrompt && (
        <div className="store-drawer-overlay store-track-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setTrackPrompt(false); }}>
          <form className="store-track-prompt" onSubmit={trackPromptForm}>
            <button type="button" className="store-icon-btn store-prompt-close" onClick={() => setTrackPrompt(false)} aria-label="Close">
              <Icon name="close" size={18} />
            </button>
            <span className="store-empty-icon"><Icon name="package" size={30} /></span>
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
            <button type="button" className="store-text-btn" onClick={() => navigate('/store/orders')}>
              Or look up an order here
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
