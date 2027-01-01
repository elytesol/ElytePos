/* Shared storefront helpers: pricing, cart lines, numeric validation and route parsing. */

export const CART_KEY = 'elyte_store_cart';
export const WISHLIST_KEY = 'elyte_store_wishlist';
export const PAGE_SIZE = 12;

export function safeNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function roundMoney(value) {
  return Math.round(safeNumber(value) * 100) / 100;
}

export function clampQuantity(value, max = 9999) {
  const num = Math.floor(safeNumber(value, 0));
  return Math.max(1, Math.min(Math.round(max), num));
}

export function productPortions(product) {
  return Array.isArray(product?.portions) ? product.portions : [];
}

export function portionPrice(product, option) {
  if (!option) return roundMoney(product?.selling_price || 0);
  const explicit = option.price;
  if (explicit !== null && explicit !== undefined && explicit !== '' && Number.isFinite(Number(explicit))) {
    return roundMoney(Number(explicit));
  }
  const multiplier = safeNumber(option.multiplier, 1);
  return roundMoney(safeNumber(product?.selling_price) * (multiplier > 0 ? multiplier : 1));
}

export function resolvedPortion(product, portionName) {
  const portions = productPortions(product);
  if (!portions.length) return null;
  const wanted = String(portionName || '').trim().toLowerCase();
  if (!wanted) return portions[0] || null;
  return portions.find((item) => String(item.name || '').toLowerCase() === wanted) || portions[0] || null;
}

export function priceForSelection(product, portionName = '') {
  const portions = productPortions(product);
  const portion = portions.length ? resolvedPortion(product, portionName) : null;
  return {
    portion,
    portion_name: portion ? String(portion.name) : '',
    unit_price: portion ? portionPrice(product, portion) : roundMoney(product?.selling_price || 0)
  };
}

export function cartKey(productId, portionName = '') {
  return `${productId}|${portionName || ''}`;
}

export function buildCartLine(product, portionName = '', quantity = 1, maxStock = null) {
  const { portion_name, unit_price } = priceForSelection(product, portionName);
  const stockLimit = maxStock !== null && maxStock !== undefined
    ? Math.max(0, Math.floor(safeNumber(maxStock, 0)))
    : Math.max(0, Math.floor(safeNumber(product?.stock_quantity, 0)));
  const safeQty = clampQuantity(quantity, stockLimit || 9999);
  return {
    key: cartKey(product.id, portion_name),
    product_id: product.id,
    product_name: String(product.name || ''),
    portion_name,
    unit_price,
    quantity: safeQty,
    image_url: product.image_url || '',
    category_name: product.category_name || 'General',
    sku: product.sku || '',
    stock_quantity: stockLimit || null
  };
}

export function cartCount(items) {
  return (Array.isArray(items) ? items : []).reduce((sum, line) => sum + safeNumber(line.quantity), 0);
}

export function cartSubtotal(items) {
  return roundMoney((Array.isArray(items) ? items : []).reduce(
    (sum, line) => sum + safeNumber(line.unit_price) * safeNumber(line.quantity), 0
  ));
}

export function deliveryFee(store) {
  return roundMoney(Math.max(0, safeNumber(store?.delivery_fee)));
}

export function cartTotal(items, store) {
  return roundMoney(cartSubtotal(items) + deliveryFee(store));
}

export function isSaleProduct(product) {
  const compare = product?.compare_at_price ?? product?.compare_price ?? product?.regular_price;
  const base = safeNumber(compare, 0);
  return base > safeNumber(product?.selling_price, 0);
}

export function productBadge(product) {
  const stock = safeNumber(product?.stock_quantity, 0);
  if (stock <= 5) return { label: `Only ${Math.max(0, stock)} left`, tone: 'low' };
  return { label: 'In stock', tone: 'ok' };
}

export function formatQty(value) {
  const num = safeNumber(value, 0);
  return Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100);
}

/* Route parsing: all customer routes live under /store */
export function parseRoute(pathname, search = '') {
  const raw = String(pathname || '/store').replace(/\/+$/, '') || '/store';
  const clean = raw === '/store' ? '' : raw.startsWith('/store/') ? raw.slice('/store'.length) : null;
  const params = new URLSearchParams(String(search || ''));

  if (clean === null) return { view: 'home', path: '/store', params, orderNo: '', productId: '' };
  if (clean === '') return { view: 'home', path: '/store', params, orderNo: '', productId: '' };
  if (clean === '/shop') return { view: 'shop', path: '/store/shop', params, orderNo: '', productId: '' };
  if (clean === '/cart') return { view: 'cart', path: '/store/cart', params, orderNo: '', productId: '' };
  if (clean === '/checkout') return { view: 'checkout', path: '/store/checkout', params, orderNo: '', productId: '' };
  if (clean === '/orders') return { view: 'orders', path: '/store/orders', params, orderNo: '', productId: '' };
  if (clean === '/about') return { view: 'about', path: '/store/about', params, orderNo: '', productId: '' };
  if (clean === '/contact') return { view: 'contact', path: '/store/contact', params, orderNo: '', productId: '' };

  const productMatch = /^\/product\/([^/]+)$/.exec(clean);
  if (productMatch) {
    let productId = productMatch[1];
    try { productId = decodeURIComponent(productId); } catch { /* keep raw */ }
    return { view: 'product', path: clean, params, orderNo: '', productId };
  }

  const trackMatch = /^\/track\/([^/]+)$/.exec(clean);
  if (trackMatch) {
    let orderNo = trackMatch[1];
    try { orderNo = decodeURIComponent(orderNo); } catch { /* keep raw */ }
    return { view: 'track', path: clean, params, orderNo, productId: '' };
  }

  return { view: 'notfound', path: `/store${clean}`, params, orderNo: '', productId: '' };
}

export function storeUrl(path = '/store', query = '') {
  const safePath = String(path || '/store').startsWith('/store') ? String(path) : `/store${String(path).startsWith('/') ? '' : '/'}${path}`;
  return query ? `${safePath}?${String(query).replace(/^\?/, '')}` : safePath;
}

export function loadJson(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '');
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

const CATEGORY_IMAGES = {
  Dresses: '/store/images/dress-floral.jpg',
  Handbags: '/store/images/handbag-tan.jpg',
  Shoes: '/store/images/shoes-heels.jpg',
  Jewellery: '/store/images/jewellery.jpg',
  Fragrances: '/store/images/perfume.jpg',
  Outerwear: '/store/images/jacket.jpg',
  Accessories: '/store/images/accessories.jpg'
};

export function categoryImage(name) {
  return CATEGORY_IMAGES[String(name || '').trim()] || '';
}

export function categoryGradient(index) {
  const palettes = [
    'linear-gradient(135deg, var(--st-primary), var(--st-primary-dark))',
    'linear-gradient(135deg, var(--st-primary-dark), var(--st-hero-to))',
    'linear-gradient(135deg, var(--st-hero-from), var(--st-primary))',
    'linear-gradient(135deg, var(--st-hero-to), var(--st-primary-dark))',
    'linear-gradient(135deg, var(--st-primary), var(--st-hero-to))',
    'linear-gradient(135deg, var(--st-hero-from), var(--st-primary-dark))'
  ];
  return palettes[Math.abs(Number(index) || 0) % palettes.length];
}

export function paymentLabel(method) {
  return String(method || '').toUpperCase() === 'MPESA' ? 'M-Pesa' : 'Cash on delivery';
}
