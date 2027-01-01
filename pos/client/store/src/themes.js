export const THEMES = [
  {
    id: 'emerald',
    name: 'Emerald Elegance',
    primary: '#065f46',
    primaryDark: '#043c2f',
    accent: '#c9a227',
    background: '#f5faf7',
    surface: '#ffffff',
    text: '#132a23',
    muted: '#5d766e',
    border: '#d7e8df',
    heroFrom: '#063d30',
    heroTo: '#0c7a5b',
    fontHeading: "Georgia, 'Times New Roman', serif",
    fontBody: "'Segoe UI', system-ui, -apple-system, sans-serif",
    headingTransform: 'none',
    cardRadius: '16px',
    suitableFor: ['wines-spirits', 'restaurant', 'general']
  },
  {
    id: 'sunset',
    name: 'Amber Sunset',
    primary: '#c2410c',
    primaryDark: '#7c2d12',
    accent: '#f59e0b',
    background: '#fff8f0',
    surface: '#fffdf9',
    text: '#3a1d0f',
    muted: '#8a6248',
    border: '#f4dfc9',
    heroFrom: '#7c2d12',
    heroTo: '#ea580c',
    fontHeading: "'Trebuchet MS', 'Segoe UI', sans-serif",
    fontBody: "'Segoe UI', system-ui, -apple-system, sans-serif",
    headingTransform: 'none',
    cardRadius: '18px',
    suitableFor: ['restaurant', 'mini-supermarket', 'general']
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    primary: '#1e3a8a',
    primaryDark: '#0f1f3d',
    accent: '#38bdf8',
    background: '#f3f7fc',
    surface: '#ffffff',
    text: '#0f1f3d',
    muted: '#5b6f91',
    border: '#d8e3f3',
    heroFrom: '#0b1630',
    heroTo: '#1d4ed8',
    fontHeading: "'Segoe UI', system-ui, -apple-system, sans-serif",
    fontBody: "'Segoe UI', system-ui, -apple-system, sans-serif",
    headingTransform: 'uppercase',
    cardRadius: '10px',
    suitableFor: ['wines-spirits', 'pharmacy', 'general']
  },
  {
    id: 'rose',
    name: 'Rose Boutique',
    primary: '#be185d',
    primaryDark: '#831843',
    accent: '#f472b6',
    background: '#fff5f8',
    surface: '#ffffff',
    text: '#3d162b',
    muted: '#8a5c73',
    border: '#f5d7e4',
    heroFrom: '#831843',
    heroTo: '#db2777',
    fontHeading: "Georgia, 'Times New Roman', serif",
    fontBody: "'Segoe UI', system-ui, -apple-system, sans-serif",
    headingTransform: 'none',
    cardRadius: '22px',
    suitableFor: ['boutique', 'restaurant', 'pharmacy', 'general']
  },
  {
    id: 'mono',
    name: 'Monochrome Minimal',
    primary: '#18181b',
    primaryDark: '#09090b',
    accent: '#71717a',
    background: '#fafafa',
    surface: '#ffffff',
    text: '#18181b',
    muted: '#71717a',
    border: '#e4e4e7',
    heroFrom: '#18181b',
    heroTo: '#3f3f46',
    fontHeading: "'Segoe UI', system-ui, -apple-system, sans-serif",
    fontBody: "'Segoe UI', system-ui, -apple-system, sans-serif",
    headingTransform: 'uppercase',
    cardRadius: '4px',
    suitableFor: ['mini-supermarket', 'pharmacy', 'general']
  }
];

export function getTheme(id) {
  return THEMES.find((theme) => theme.id === id) || THEMES[0];
}

export const SLIDER_SETS = {
  'wines-spirits': [
    { eyebrow: 'Curated cellar', title: 'Fine Wines & Spirits, Delivered', text: 'Explore our handpicked selection of premium spirits, wines, beers and mixers — ready for your next occasion.', tag: 'Same-day local delivery' },
    { eyebrow: 'Something special', title: 'Raise a Glass to Good Taste', text: 'From smooth whiskies to chilled favourites, order online with ease and pay via M-Pesa or on delivery.', tag: 'M-Pesa & cash on delivery' },
    { eyebrow: 'Stocked for every moment', title: 'Your Favourites, One Click Away', text: 'Browse live stock, pick your preferred portion and let us bring the drinks to your door.', tag: 'Live stock updates' }
  ],
  restaurant: [
    { eyebrow: 'Fresh daily', title: 'Great Food, Delivered Fresh', text: 'Order from our kitchen online and enjoy your favourites from the comfort of home.', tag: 'Prepared to order' },
    { eyebrow: 'Made for sharing', title: 'A Table Full of Favourites', text: 'Pick your meals, sides and drinks in a few taps — we will handle the rest.', tag: 'Easy online checkout' },
    { eyebrow: 'At your service', title: 'Dine In, Take Away or Delivered', text: 'Simple ordering, clear pricing and reliable delivery straight to your address.', tag: 'M-Pesa & cash on delivery' }
  ],
  'mini-supermarket': [
    { eyebrow: 'Everyday essentials', title: 'All You Need, Delivered Today', text: 'Groceries, drinks and household favourites at fair prices — ordered online in minutes.', tag: 'Shop live stock' },
    { eyebrow: 'Freshly stocked', title: 'Quality Products, Every Day', text: 'Browse our aisles from your phone and skip the queue with doorstep delivery.', tag: 'No queue, no hassle' },
    { eyebrow: 'Neighbourhood delivery', title: 'Your Shop Comes to You', text: 'Add items to your cart, choose M-Pesa or cash on delivery, and track your order.', tag: 'Track your order' }
  ],
  pharmacy: [
    { eyebrow: 'Care you can count on', title: 'Health Essentials Delivered Discreetly', text: 'Browse everyday wellness and pharmacy essentials with clear prices and simple ordering.', tag: 'Discreet delivery' },
    { eyebrow: 'Always within reach', title: 'Care at Your Doorstep', text: 'Order online with M-Pesa or cash on delivery and follow your order until it arrives.', tag: 'Live order tracking' },
    { eyebrow: 'Trusted service', title: 'Simple, Reliable, Fast', text: 'Check current stock, place your order and receive updates every step of the way.', tag: 'Every step tracked' }
  ],
  boutique: [
    { eyebrow: 'TenWi Boutique · New Season', title: 'Dresses Worth Keeping', text: 'Handpicked silhouettes, soft fabrics and timeless pieces curated for the way you dress every day.', tag: 'Local & nationwide delivery', image: '/store/images/dress-blue.jpg' },
    { eyebrow: 'The Finishing Touches', title: 'Bags, Heels & Little Luxuries', text: 'Complete every look with our edit of leather totes, statement jewellery and signature scents.', tag: 'Pay with M-Pesa', image: '/store/images/handbag-tan.jpg' },
    { eyebrow: 'Curated With Care', title: 'Your Style, Delivered', text: 'Shop live boutique stock from your phone, order in minutes and follow your parcel to your door.', tag: 'Live stock · Order tracking', image: '/store/images/fashion-hero.jpg' }
  ],
  general: [
    { eyebrow: 'Shop online', title: 'Browse Our Catalogue & Order Online', text: 'Discover our latest stock, add items to your cart and choose M-Pesa or cash on delivery.', tag: 'Fast local delivery' },
    { eyebrow: 'Simple & convenient', title: 'Quality You Can Order Anytime', text: 'Real-time availability, straightforward pricing and updates from order to doorstep.', tag: 'Live stock updates' },
    { eyebrow: 'We deliver', title: 'From Our Shelves to Your Door', text: 'Place your order in minutes and track its progress right here on our storefront.', tag: 'Track every order' }
  ]
};

export function getSliderSet(sliderStyle, businessType) {
  const style = String(sliderStyle || 'auto').toLowerCase();
  if (style !== 'auto' && style !== 'classic' && SLIDER_SETS[style]) return SLIDER_SETS[style];
  const type = String(businessType || 'general').toLowerCase();
  return SLIDER_SETS[type] || SLIDER_SETS.general;
}

export const STATUS_STEPS = ['pending', 'processing', 'dispatched', 'delivered'];

export const STATUS_LABELS = {
  pending: 'Pending',
  processing: 'Processing',
  dispatched: 'Dispatched',
  delivered: 'Delivered'
};

export const STATUS_DESCRIPTIONS = {
  pending: 'Order received and awaiting confirmation',
  processing: 'We are preparing your order',
  dispatched: 'Your order is on its way',
  delivered: 'Your order has been delivered'
};

export function statusStepIndex(status) {
  const index = STATUS_STEPS.indexOf(String(status || '').toLowerCase());
  return index < 0 ? 0 : index;
}
