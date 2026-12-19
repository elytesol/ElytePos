import {
  BookOpen,
  Cross,
  Hammer,
  LayoutGrid,
  Shirt,
  Smartphone,
  Sparkles,
  Sprout,
  Store,
  Wine,
  Wrench,
} from 'lucide-react';

const BY_SLUG = {
  'mini-supermarket': Store,
  hardware: Hammer,
  cosmetics: Sparkles,
  pharmacy: Cross,
  'wines-spirits': Wine,
  'phone-electronics': Smartphone,
  'auto-spare-parts': Wrench,
  'agro-vet': Sprout,
  'clothing-shoes': Shirt,
  'stationery-bookshop': BookOpen,
  'general-other': LayoutGrid,
};

const BY_NAME = {
  store: Store,
  hammer: Hammer,
  sparkles: Sparkles,
  cross: Cross,
  wine: Wine,
  smartphone: Smartphone,
  wrench: Wrench,
  sprout: Sprout,
  shirt: Shirt,
  'book-open': BookOpen,
  'layout-grid': LayoutGrid,
};

export function iconForBusiness(slug, icon) {
  return BY_SLUG[slug] || BY_NAME[String(icon || '').toLowerCase().replace(/_/g, '-')] || LayoutGrid;
}

export default function BusinessTypeIcon({ slug, icon, size = 24, strokeWidth = 1.8, ...rest }) {
  const Icon = iconForBusiness(slug, icon);
  return <Icon size={size} strokeWidth={strokeWidth} {...rest} />;
}
