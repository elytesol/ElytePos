import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, whatsappUrl } from '../api.js';
import { Icon } from './Icons.jsx';

export default function Header({
  store, businessName, currency, products, categories,
  cartCount, cartSubtotal, wishlistCount, route,
  navigate, onOpenCart, onTrackPrompt
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const searchRef = useRef(null);
  const catRef = useRef(null);

  const waLink = whatsappUrl(
    store?.whatsapp_number || store?.phone,
    `Hello ${businessName}, I have a question about ordering online.`
  );

  useEffect(() => {
    setMobileOpen(false);
    setCatOpen(false);
    setSearchOpen(false);
  }, [route.path, route.search]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setCatOpen(false);
        setSearchOpen(false);
      }
    };
    const onDocClick = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) setSearchOpen(false);
      if (catRef.current && !catRef.current.contains(event.target)) setCatOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, []);

  const suggestions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (term.length < 2) return [];
    return (products || []).filter((product) => [product.name, product.category_name, product.sku]
      .some((field) => String(field || '').toLowerCase().includes(term))).slice(0, 5);
  }, [products, searchTerm]);

  const submitSearch = (event) => {
    event.preventDefault();
    const term = searchTerm.trim();
    setSearchOpen(false);
    navigate(term ? `/store/shop?q=${encodeURIComponent(term)}` : '/store/shop');
  };

  const isActive = (path) => path === '/store'
    ? route.view === 'home'
    : route.path === path || (path === '/store/shop' && route.view === 'shop' && !route.params.get('wishlist'));

  return (
    <>
      <div className="store-topbar">
        <div className="store-container store-topbar-inner">
          <div className="store-topbar-left">
            {store?.address && <span className="store-topbar-item"><Icon name="pin" size={13} /> {store.address}</span>}
            {store?.phone && (
              <a className="store-topbar-item" href={`tel:${String(store.phone).replace(/\s/g, '')}`}>
                <Icon name="phone" size={13} /> {store.phone}
              </a>
            )}
          </div>
          <div className="store-topbar-right">
            <button type="button" className="store-topbar-link" onClick={onTrackPrompt}>
              <Icon name="package" size={13} /> Track order
            </button>
            <button type="button" className="store-topbar-link" onClick={() => navigate('/store/orders')}>
              <Icon name="user" size={13} /> My orders
            </button>
            {waLink && (
              <a className="store-topbar-link" href={waLink} target="_blank" rel="noreferrer">
                <Icon name="whatsapp" size={13} /> WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>

      <header className="store-header">
        <div className="store-container store-header-inner">
          <button
            type="button"
            className="store-icon-btn store-mobile-toggle"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            <Icon name={mobileOpen ? 'close' : 'menu'} size={22} />
          </button>

          <button type="button" className="store-brand" onClick={() => navigate('/store')} aria-label={`${businessName} home`}>
            {store?.logo_url ? (
              <img className="store-logo" src={store.logo_url} alt={businessName} />
            ) : (
              <span className="store-logo-fallback">{businessName.charAt(0).toUpperCase()}</span>
            )}
            <span className="store-brand-text">
              <strong>{businessName}</strong>
              {store?.tagline && <small>{store.tagline}</small>}
            </span>
          </button>

          <nav className="store-nav" aria-label="Primary navigation">
            <button type="button" className={`store-nav-link ${isActive('/store') ? 'active' : ''}`} onClick={() => navigate('/store')}>
              Home
            </button>
            <button type="button" className={`store-nav-link ${isActive('/store/shop') ? 'active' : ''}`} onClick={() => navigate('/store/shop')}>
              Shop
            </button>
            <div className="store-nav-dropdown" ref={catRef}>
              <button
                type="button"
                className={`store-nav-link ${route.view === 'shop' && route.params.get('category') ? 'active' : ''}`}
                onClick={() => setCatOpen((open) => !open)}
                aria-expanded={catOpen}
                aria-haspopup="menu"
              >
                Categories <Icon name="down" size={14} />
              </button>
              {catOpen && (
                <div className="store-dropdown" role="menu">
                  <button type="button" role="menuitem" onClick={() => { setCatOpen(false); navigate('/store/shop'); }}>
                    All products <span>{products.length}</span>
                  </button>
                  {(categories || []).map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      role="menuitem"
                      onClick={() => navigate(`/store/shop?category=${encodeURIComponent(category.id)}`)}
                    >
                      {category.name} <span>{category.product_count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" className={`store-nav-link ${route.view === 'about' ? 'active' : ''}`} onClick={() => navigate('/store/about')}>
              About
            </button>
            <button type="button" className={`store-nav-link ${route.path === '/store/contact' ? 'active' : ''}`} onClick={() => navigate('/store/contact')}>
              Contact
            </button>
          </nav>

          <div className="store-header-actions">
            <div className="store-header-search" ref={searchRef}>
              <form className={`store-search-box ${searchOpen ? 'open' : ''}`} onSubmit={submitSearch} role="search">
                <button
                  type="button"
                  className="store-icon-btn store-search-toggle"
                  onClick={() => setSearchOpen((open) => !open)}
                  aria-label="Toggle product search"
                >
                  <Icon name="search" size={19} />
                </button>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => { setSearchTerm(event.target.value); setSearchOpen(true); }}
                  onFocus={() => setSearchOpen(true)}
                  placeholder="Search products…"
                  aria-label="Search products"
                />
              </form>
              {searchOpen && searchTerm.trim().length >= 2 && (
                <div className="store-search-results">
                  {suggestions.length ? (
                    <>
                      {suggestions.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          className="store-search-result"
                          onClick={() => { setSearchOpen(false); navigate(`/store/product/${encodeURIComponent(product.id)}`); }}
                        >
                          <span className="store-search-result-thumb">
                            {product.image_url
                              ? <img src={product.image_url} alt="" />
                              : String(product.name || '?').charAt(0).toUpperCase()}
                          </span>
                          <span className="store-search-result-copy">
                            <strong>{product.name}</strong>
                            <small>{product.category_name}</small>
                          </span>
                          <strong>{formatMoney(product.selling_price, currency)}</strong>
                        </button>
                      ))}
                      <button type="button" className="store-search-all" onClick={submitSearch}>
                        View all results for “{searchTerm.trim()}” <Icon name="arrow" size={14} />
                      </button>
                    </>
                  ) : (
                    <p className="store-search-empty">No matching products found.</p>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="store-header-icon-btn"
              onClick={() => navigate('/store/shop?wishlist=1')}
              aria-label={`Wishlist, ${wishlistCount} saved`}
              title="Wishlist"
            >
              <Icon name="heart" size={19} filled={wishlistCount > 0} />
              {wishlistCount > 0 && <em className="store-icon-badge">{wishlistCount}</em>}
            </button>

            <button type="button" className="store-cart-btn" onClick={onOpenCart} aria-label={`Open cart, ${Math.round(cartCount)} items`}>
              <Icon name="cart" size={18} />
              <span className="store-cart-btn-copy">
                <strong>Cart</strong>
                {cartCount > 0 && <small>{formatMoney(cartSubtotal, currency)}</small>}
              </span>
              <em className="store-cart-count">{Math.round(cartCount)}</em>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="store-mobile-menu" aria-label="Mobile navigation">
            <button type="button" onClick={() => navigate('/store')}><Icon name="store" size={16} /> Home</button>
            <button type="button" onClick={() => navigate('/store/shop')}><Icon name="grid" size={16} /> Shop all</button>
            {(categories || []).map((category) => (
              <button key={category.id} type="button" className="store-mobile-sub" onClick={() => navigate(`/store/shop?category=${encodeURIComponent(category.id)}`)}>
                {category.name} <span>{category.product_count}</span>
              </button>
            ))}
            <div className="store-mobile-divider" />
            <button type="button" onClick={() => navigate('/store/orders')}><Icon name="user" size={16} /> My orders</button>
            <button type="button" onClick={() => navigate('/store/about')}><Icon name="pin" size={16} /> About &amp; contact</button>
            {waLink && <a href={waLink} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={16} /> Chat on WhatsApp</a>}
          </nav>
        )}
      </header>
    </>
  );
}
