import { useEffect, useMemo, useState } from 'react';
import { PAGE_SIZE, portionPrice, productPortions, safeNumber } from '../utils.js';
import { Icon } from './Icons.jsx';
import ProductCard from './ProductCard.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import { EmptyState, SkeletonGrid } from './Ui.jsx';

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name-asc', label: 'Name: A–Z' },
  { value: 'newest', label: 'Newest' }
];

function displayPrice(product) {
  const portions = productPortions(product);
  return portions.length ? portionPrice(product, portions[0]) : safeNumber(product?.selling_price);
}

export default function ShopPage({
  products, categories, currency, loading, error, onRetry,
  route, navigate, onAdd, wishlist, onToggleWishlist
}) {
  const initialCategory = route.params.get('category') || 'all';
  const initialQuery = route.params.get('q') || '';
  const initialSort = route.params.get('sort') || 'featured';
  const initialWishlist = route.params.get('wishlist') === '1';

  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState(SORTS.some((s) => s.value === initialSort) ? initialSort : 'featured');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [wishlistOnly, setWishlistOnly] = useState(initialWishlist);
  const [minPrice, setMinPrice] = useState(null);
  const [maxPrice, setMaxPrice] = useState(null);
  const [view, setView] = useState('grid');
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const priceBounds = useMemo(() => {
    if (!products.length) return { min: 0, max: 0 };
    const prices = products.map(displayPrice).filter((n) => Number.isFinite(n));
    return {
      min: Math.floor(Math.min(...prices)),
      max: Math.ceil(Math.max(...prices))
    };
  }, [products]);

  useEffect(() => {
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
  }, [priceBounds.min, priceBounds.max]);

  useEffect(() => {
    setCategory(route.params.get('category') || 'all');
    setQuery(route.params.get('q') || '');
    const nextSort = route.params.get('sort') || 'featured';
    setSort(SORTS.some((s) => s.value === nextSort) ? nextSort : 'featured');
    setWishlistOnly(route.params.get('wishlist') === '1');
    setPage(1);
  }, [route.search]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const min = minPrice === null ? priceBounds.min : safeNumber(minPrice, priceBounds.min);
    const max = maxPrice === null ? priceBounds.max : safeNumber(maxPrice, priceBounds.max);

    const list = products.filter((product) => {
      if (category !== 'all' && String(product.category_id) !== String(category)) return false;
      if (inStockOnly && safeNumber(product.stock_quantity, 0) <= 0) return false;
      if (wishlistOnly && !wishlist.includes(String(product.id))) return false;
      const price = displayPrice(product);
      if (price < min || price > max) return false;
      if (term) {
        const haystack = [product.name, product.category_name, product.description, product.sku]
          .some((field) => String(field || '').toLowerCase().includes(term));
        if (!haystack) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sort) {
      case 'price-asc':
        sorted.sort((a, b) => displayPrice(a) - displayPrice(b) || String(a.name).localeCompare(String(b.name)));
        break;
      case 'price-desc':
        sorted.sort((a, b) => displayPrice(b) - displayPrice(a) || String(a.name).localeCompare(String(b.name)));
        break;
      case 'name-asc':
        sorted.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
        break;
      case 'newest':
        sorted.sort((a, b) => safeNumber(b.id) - safeNumber(a.id));
        break;
      default:
        break;
    }
    return sorted;
  }, [products, category, query, inStockOnly, wishlistOnly, minPrice, maxPrice, priceBounds, sort, wishlist]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  const activeCategory = categories.find((c) => String(c.id) === String(category));
  const priceChanged = minPrice !== null && maxPrice !== null
    && (minPrice > priceBounds.min || maxPrice < priceBounds.max);
  const hasFilters = category !== 'all' || Boolean(query.trim()) || priceChanged
    || wishlistOnly || !inStockOnly;

  const clearFilters = () => {
    setCategory('all');
    setQuery('');
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
    setInStockOnly(true);
    setWishlistOnly(false);
    setPage(1);
  };

  const setPriceMin = (value) => {
    const parsed = Math.max(priceBounds.min, Math.min(priceBounds.max, Math.round(safeNumber(value, priceBounds.min))));
    setMinPrice(Math.min(parsed, safeNumber(maxPrice, priceBounds.max)));
    setPage(1);
  };

  const setPriceMax = (value) => {
    const parsed = Math.max(priceBounds.min, Math.min(priceBounds.max, Math.round(safeNumber(value, priceBounds.max))));
    setMaxPrice(Math.max(parsed, safeNumber(minPrice, priceBounds.min)));
    setPage(1);
  };

  const cardProps = {
    currency,
    onAdd,
    onOpenProduct: (id) => navigate(`/store/product/${encodeURIComponent(id)}`),
    wishlist,
    onToggleWishlist
  };

  const chips = [];
  if (category !== 'all') chips.push({ label: activeCategory ? activeCategory.name : `Category ${category}`, clear: () => { setCategory('all'); setPage(1); } });
  if (query.trim()) chips.push({ label: `“${query.trim()}”`, clear: () => { setQuery(''); setPage(1); } });
  if (priceChanged) chips.push({ label: `Price ${currency} ${minPrice} – ${maxPrice}`, clear: () => { setMinPrice(priceBounds.min); setMaxPrice(priceBounds.max); setPage(1); } });
  if (wishlistOnly) chips.push({ label: 'Wishlisted', clear: () => { setWishlistOnly(false); setPage(1); } });
  if (!inStockOnly) chips.push({ label: 'Including out of stock', clear: () => { setInStockOnly(true); setPage(1); } });

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'Shop' }]} navigate={navigate} />

      <div className="store-container store-shop-wrap">
        <div className="store-page-intro">
          <span className="store-eyebrow">Our storefront</span>
          <h1>{wishlistOnly ? 'My wishlist' : activeCategory ? activeCategory.name : 'Shop all products'}</h1>
          <p>
            {wishlistOnly
              ? 'Your saved favourites, ready whenever you are.'
              : activeCategory?.description || 'Browse our live catalogue with real-time stock and straightforward pricing.'}
          </p>
        </div>

        <div className="store-shop-layout">
          <button
            type="button"
            className="store-filter-toggle"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
          >
            <Icon name="filter" size={17} /> {filtersOpen ? 'Hide filters' : 'Show filters'}
            {hasFilters && <em className="store-filter-dot" />}
          </button>

          <aside className={`store-sidebar ${filtersOpen ? 'open' : ''}`} aria-label="Product filters">
            <div className="store-sidebar-head">
              <strong><Icon name="filter" size={16} /> Filters</strong>
              {hasFilters && <button type="button" onClick={clearFilters}>Clear all</button>}
            </div>

            <div className="store-filter-group">
              <h3>Search</h3>
              <label className="store-sidebar-search">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                  placeholder="Search products…"
                  aria-label="Filter products by keyword"
                />
              </label>
            </div>

            <div className="store-filter-group">
              <h3>Categories</h3>
              <ul className="store-filter-categories">
                <li>
                  <button type="button" className={category === 'all' ? 'active' : ''} onClick={() => { setCategory('all'); setPage(1); }}>
                    <span>All products</span><em>{products.length}</em>
                  </button>
                </li>
                {categories.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={String(category) === String(item.id) ? 'active' : ''}
                      onClick={() => { setCategory(item.id); setPage(1); }}
                    >
                      <span>{item.name}</span><em>{item.product_count}</em>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {products.length > 0 && (
              <div className="store-filter-group">
                <h3>Price range</h3>
                <div className="store-price-values">
                  <label>
                    <span>Min</span>
                    <input type="number" min={priceBounds.min} max={priceBounds.max} value={minPrice ?? priceBounds.min}
                      onChange={(event) => setPriceMin(event.target.value)} aria-label="Minimum price" />
                  </label>
                  <span className="store-price-dash">–</span>
                  <label>
                    <span>Max</span>
                    <input type="number" min={priceBounds.min} max={priceBounds.max} value={maxPrice ?? priceBounds.max}
                      onChange={(event) => setPriceMax(event.target.value)} aria-label="Maximum price" />
                  </label>
                </div>
                <input
                  className="store-price-slider"
                  type="range"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  value={maxPrice ?? priceBounds.max}
                  onChange={(event) => setPriceMax(event.target.value)}
                  aria-label="Maximum price slider"
                />
                <small className="store-muted">{currency} {priceBounds.min} – {currency} {priceBounds.max}</small>
              </div>
            )}

            <div className="store-filter-group">
              <h3>Availability</h3>
              <label className="store-checkbox">
                <input type="checkbox" checked={inStockOnly} onChange={(event) => { setInStockOnly(event.target.checked); setPage(1); }} />
                <span>In stock only</span>
              </label>
              <label className="store-checkbox">
                <input type="checkbox" checked={wishlistOnly} onChange={(event) => { setWishlistOnly(event.target.checked); setPage(1); }} />
                <span>My wishlist ({wishlist.length})</span>
              </label>
            </div>
          </aside>

          <div className="store-shop-content">
            <div className="store-toolbar">
              <p className="store-result-count">
                {loading ? 'Loading products…' : filtered.length
                  ? <>Showing <strong>{start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)}</strong> of <strong>{filtered.length}</strong> products</>
                  : 'No products found'}
              </p>
              <div className="store-toolbar-actions">
                <label className="store-sort">
                  <span>Sort by</span>
                  <select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }} aria-label="Sort products">
                    {SORTS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <div className="store-view-toggle" role="group" aria-label="Product layout">
                  <button type="button" className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label="Grid view" aria-pressed={view === 'grid'}>
                    <Icon name="grid" size={16} />
                  </button>
                  <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="List view" aria-pressed={view === 'list'}>
                    <Icon name="list" size={16} />
                  </button>
                </div>
              </div>
            </div>

            {chips.length > 0 && (
              <div className="store-filter-chips" aria-label="Active filters">
                {chips.map((chip) => (
                  <button type="button" key={chip.label} className="store-active-chip" onClick={chip.clear}>
                    {chip.label} <Icon name="close" size={13} />
                  </button>
                ))}
                <button type="button" className="store-chips-clear" onClick={clearFilters}>Clear all</button>
              </div>
            )}

            {error ? (
              <EmptyState icon="refresh" title="Unable to load products" text={error} actionLabel="Try again" onAction={onRetry} />
            ) : loading ? (
              <SkeletonGrid count={8} layout={view} />
            ) : visible.length ? (
              <>
                <div className={`store-product-grid ${view === 'list' ? 'store-product-grid-list' : ''}`}>
                  {visible.map((product) => (
                    <ProductCard key={product.id} product={product} layout={view} {...cardProps} />
                  ))}
                </div>
                {pageCount > 1 && (
                  <nav className="store-pagination" aria-label="Product pages">
                    <button type="button" disabled={currentPage <= 1} onClick={() => { setPage(currentPage - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                      <Icon name="left" size={15} /> Prev
                    </button>
                    {Array.from({ length: pageCount }).map((_, index) => (
                      <button
                        type="button"
                        key={index}
                        className={index + 1 === currentPage ? 'active' : ''}
                        aria-current={index + 1 === currentPage ? 'page' : undefined}
                        onClick={() => { setPage(index + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      >
                        {index + 1}
                      </button>
                    ))}
                    <button type="button" disabled={currentPage >= pageCount} onClick={() => { setPage(currentPage + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                      Next <Icon name="right" size={15} />
                    </button>
                  </nav>
                )}
              </>
            ) : (
              <EmptyState
                icon={wishlistOnly ? 'heart' : 'search'}
                title={wishlistOnly ? 'Your wishlist is empty' : 'No products match your filters'}
                text={wishlistOnly
                  ? 'Tap the heart on any product to save it for later.'
                  : 'Try adjusting your search, category or price range.'}
                actionLabel={hasFilters ? 'Clear all filters' : undefined}
                onAction={clearFilters}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
