/**
 * Concrete reference data used for the marketing site and as an offline
 * fallback when the API is not reachable during local preview.
 * The live API (GET /business-types, GET /plans) always wins when available.
 */

export const BUSINESS_TYPES = [
  {
    slug: 'mini-supermarket',
    name: 'Mini-Supermarket',
    description: 'Fast checkout, stock control and daily collections for busy neighbourhood stores.',
    icon: 'store',
  },
  {
    slug: 'hardware',
    name: 'Hardware Store',
    description: 'Track thousands of SKUs, manage suppliers and handle large, multi-item sales with ease.',
    icon: 'hammer',
  },
  {
    slug: 'cosmetics',
    name: 'Cosmetics & Beauty',
    description: 'Manage product lines, expiry dates and loyal customers from one simple till.',
    icon: 'sparkles',
  },
  {
    slug: 'pharmacy',
    name: 'Pharmacy',
    description: 'Batch and expiry tracking, compliant sales and a full audit trail for every transaction.',
    icon: 'cross',
  },
  {
    slug: 'wines-spirits',
    name: 'Wines & Spirits — ready-made catalogue available',
    shortName: 'Wines & Spirits',
    description: 'Sell by bottle or carton with a ready-made catalogue for wines and spirits.',
    icon: 'wine',
  },
  {
    slug: 'phone-electronics',
    name: 'Phone & Electronics',
    description: 'IMEI-aware sales, warranty tracking and accessory bundles right at the till.',
    icon: 'smartphone',
  },
  {
    slug: 'auto-spare-parts',
    name: 'Auto Spare Parts',
    description: 'Fit parts to vehicles, track suppliers and navigate complex spare-part catalogues.',
    icon: 'wrench',
  },
  {
    slug: 'agro-vet',
    name: 'Agro-Vet & Farm Supplies',
    description: 'Seeds, fertiliser and animal-health products with batch and expiry visibility.',
    icon: 'sprout',
  },
  {
    slug: 'clothing-shoes',
    name: 'Clothing & Shoes',
    description: 'Sizes, colours and styles made simple with clear stock levels for every variant.',
    icon: 'shirt',
  },
  {
    slug: 'stationery-bookshop',
    name: 'Stationery & Bookshop',
    description: 'Handle high-volume, low-margin sales and fast-moving titles without slowing down.',
    icon: 'book-open',
  },
  {
    slug: 'general-other',
    name: 'General & Other',
    description: 'Any retail or wholesale business — fully configurable to match the way you work.',
    icon: 'layout-grid',
  },
];

export const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    tier: 'starter',
    monthly_price: 2500,
    description: 'Everything a small shop needs to sell faster and track stock properly.',
    features: [
      'Fast checkout & 80mm receipts',
      'M-Pesa STK push and cash',
      'Stock levels & re-order alerts',
      'Daily collections dashboard',
      'Customer records',
      '1 user, 1 branch',
    ],
    max_users: 1,
    max_branches: 1,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: false,
  },
  {
    id: 'standard',
    name: 'Standard',
    tier: 'standard',
    monthly_price: 5000,
    description: 'For growing businesses that need suppliers, multiple users and better reporting.',
    features: [
      'Everything in Starter',
      'Supplier management & purchase orders',
      'Fast movers & sales reports',
      'Role-based access (up to 3 users)',
      'Barcode scanning ready',
      '2 branches',
    ],
    max_users: 3,
    max_branches: 2,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    tier: 'pro',
    monthly_price: 9500,
    description: 'Multi-branch control, transfers and audit logs for serious operations.',
    features: [
      'Everything in Standard',
      'Multi-branch stock transfers',
      'Audit logs & activity history',
      'Expiry and batch tracking',
      '10 users, 5 branches',
      'Priority support',
    ],
    max_users: 10,
    max_branches: 5,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: false,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tier: 'enterprise',
    monthly_price: 18000,
    description: 'Unlimited scale, dedicated hosting options and full administrative control.',
    features: [
      'Everything in Pro',
      'Unlimited users and branches',
      'API keys and integrations',
      'Custom catalogue & onboarding',
      'Dedicated support',
      'Hosted or self-hosted deployment',
    ],
    max_users: 999,
    max_branches: 999,
    supported_platforms: ['windows', 'linux', 'online'],
    popular: false,
  },
];

export const PLATFORMS = [
  {
    id: 'windows',
    name: 'Windows App',
    short: 'Windows',
    icon: 'monitor',
    tagline: 'Install once, sell even offline.',
    description:
      'A lightweight .exe installer for Windows 10 and 11. Your data stays on your machine and syncs when you are back online.',
    points: ['Offline-first checkout', 'Local database with automatic backup', '80mm receipt printer support'],
  },
  {
    id: 'linux',
    name: 'Linux App',
    short: 'Linux',
    icon: 'terminal',
    tagline: 'The same power, open platform.',
    description:
      'Built for Ubuntu and Debian desktops. Ideal for businesses standardising on open-source hardware and infrastructure.',
    points: ['Ubuntu & Debian packages', 'Offline-first checkout', 'Full feature parity with Windows'],
  },
  {
    id: 'online',
    name: 'Hosted Online',
    short: 'Online',
    icon: 'cloud',
    tagline: 'Nothing to install. Sell from anywhere.',
    description:
      'We host your ElytePOS instance and keep it updated. Open a browser on any computer and pick up where you left off.',
    points: ['No installation or maintenance', 'Automatic updates & backups', 'Access from any branch'],
  },
];

export const DURATIONS = [
  { months: 1, label: '1 month', discount: 0, badge: '' },
  { months: 3, label: '3 months', discount: 0.1, badge: 'Save 10%' },
  { months: 6, label: '6 months', discount: 0.15, badge: 'Save 15%' },
  { months: 12, label: '12 months', discount: 0.25, badge: 'Best value · Save 25%' },
];

export function discountFor(months) {
  return DURATIONS.find((d) => d.months === Number(months))?.discount || 0;
}

export function priceFor(monthlyPrice, months) {
  const monthly = Number(monthlyPrice) || 0;
  const term = Number(months) || 1;
  return Math.round(monthly * term * (1 - discountFor(term)));
}

export function formatKES(value) {
  const amount = Number(value) || 0;
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (digits.startsWith('254') && digits.length >= 12) return digits.slice(0, 12);
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if (digits.length === 9) return `254${digits}`;
  return digits;
}

export function shortId(value) {
  if (!value) return '—';
  const text = String(value);
  return text.length > 12 ? `${text.slice(0, 8)}…${text.slice(-4)}` : text;
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}
