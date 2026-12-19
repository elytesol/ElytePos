import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  Cloud,
  Contact,
  CreditCard,
  Database,
  FileText,
  Globe2,
  Headphones,
  KeyRound,
  Layers,
  Lock,
  Monitor,
  MousePointerClick,
  PackageCheck,
  Play,
  Receipt,
  Rocket,
  ScrollText,
  ShieldCheck,
  Smartphone,
  Star,
  Terminal,
  TrendingUp,
  Truck,
  Users,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import {
  BUSINESS_TYPES,
  DURATIONS,
  PLANS,
  PLATFORMS,
  discountFor,
  formatKES,
  priceFor,
} from '../constants';
import BusinessTypeIcon from '../components/BusinessTypeIcon';
import SectionHeading from '../components/SectionHeading';

const FEATURES = [
  {
    icon: Zap,
    title: 'Fast, frictionless checkout',
    description:
      'Ring up a sale in seconds. Search by name or barcode, add items, apply a discount and take payment without hunting through menus.',
    tag: 'Speed',
  },
  {
    icon: Smartphone,
    title: 'M-Pesa, cash and more',
    description:
      'Trigger an M-Pesa STK push from the till, record cash and card payments, and reconcile everything automatically at end of day.',
    tag: 'Payments',
  },
  {
    icon: Boxes,
    title: 'Stock & re-order levels',
    description:
      'Live stock counts per branch, low-stock warnings and re-order levels so you never lose a sale because a product ran out.',
    tag: 'Inventory',
  },
  {
    icon: ArrowLeftRight,
    title: 'Multi-branch + transfers',
    description:
      'See every location in one view, move stock between branches and keep a clean record of what left and what arrived.',
    tag: 'Scale',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based access',
    description:
      'Give cashiers a till, managers reports and owners the full picture. Every user only sees what their role allows.',
    tag: 'Control',
  },
  {
    icon: BarChart3,
    title: 'Daily collections dashboards',
    description:
      'Know exactly what was collected today, by whom and by which payment method — with a clear breakdown you can close the day on.',
    tag: 'Reports',
  },
  {
    icon: TrendingUp,
    title: 'Fast movers',
    description:
      'Spot your best-selling products by quantity and revenue, so you can buy smarter and keep the shelves full of what actually sells.',
    tag: 'Insights',
  },
  {
    icon: Truck,
    title: 'Supplier management',
    description:
      'Store supplier contacts, raise purchase orders, receive stock and track what you owe — all linked to the products you sell.',
    tag: 'Purchasing',
  },
  {
    icon: Contact,
    title: 'Customer records',
    description:
      'Keep names, phones and purchase history on file. Look up a customer instantly and serve them faster on their next visit.',
    tag: 'CRM',
  },
  {
    icon: Receipt,
    title: 'Printable 80mm receipts',
    description:
      'Clean, branded receipts on standard 80mm thermal printers, with your business details, items, taxes and M-Pesa reference.',
    tag: 'Printing',
  },
  {
    icon: ScrollText,
    title: 'Complete audit logs',
    description:
      'Every price change, void, refund, stock adjustment and login is recorded with a user and timestamp. No guessing later.',
    tag: 'Security',
  },
  {
    icon: WifiOff,
    title: 'Offline Windows app + online hosting',
    description:
      'Run the desktop app without internet and sync later, or choose fully hosted online ElytePOS that works from any browser.',
    tag: 'Flexible',
  },
];

const STEPS = [
  {
    icon: MousePointerClick,
    title: 'Pick your business and plan',
    description:
      'Choose from 11 ready-made business setups, select Windows, Linux or hosted online, then pick the plan that fits your team.',
    number: '01',
  },
  {
    icon: CreditCard,
    title: 'Pay securely with M-Pesa',
    description:
      'Enter your phone number and approve the STK push on your phone. No bank card, no bank transfer, no waiting.',
    number: '02',
  },
  {
    icon: KeyRound,
    title: 'Get your licence instantly',
    description:
      'Your licence key and account are created the moment payment confirms. Download the app or open your hosted instance right away.',
    number: '03',
  },
  {
    icon: Rocket,
    title: 'Set up and start selling',
    description:
      'Load your products, connect your printer and train your team. Most businesses are trading on their first day.',
    number: '04',
  },
];

const FAQS = [
  {
    q: 'How quickly do I get access after paying?',
    a: 'Immediately. As soon as your M-Pesa payment is confirmed, ElytePOS creates your licence and sends your welcome email and WhatsApp message with the licence key, download link and setup steps. If you chose hosted online, your instance is provisioned automatically.',
  },
  {
    q: 'Do I need an internet connection to use ElytePOS?',
    a: 'Not with the desktop app. The Windows and Linux versions work offline and sync your data when you reconnect. The Hosted Online plan is browser-based and does need an internet connection, but it can be accessed from any branch or device.',
  },
  {
    q: 'Can I use my own M-Pesa Paybill or Till number?',
    a: 'Yes. Add your Paybill or Till, shortcode, passkey and consumer credentials in the client portal under M-Pesa settings. Your credentials override the platform defaults wherever supported, so your collections land in your own account.',
  },
  {
    q: 'How does the licence work?',
    a: 'Each licence is tied to one machine (or one hosted instance) and runs for the duration you purchased. The app checks the licence key with our servers periodically. You can see your expiry date, machine ID and status any time in the client portal, and we send reminders 7, 3 and 1 days before expiry.',
  },
  {
    q: 'Can I change my plan or add another branch later?',
    a: 'Yes. Contact us on 0729161741 or email hello@elytesol.com and we will help you upgrade, add users or add branches. Pro and Enterprise include multi-branch stock transfers out of the box.',
  },
  {
    q: 'Is my business data safe?',
    a: 'All communication uses HTTPS, passwords are hashed, and role-based access limits what each user can see. Every sensitive action is written to an audit log. Hosted customers get managed backups; desktop customers keep a local database with backup tools built in.',
  },
  {
    q: 'Do you offer a ready-made catalogue for my industry?',
    a: 'Yes. Wines & Spirits comes with a ready-made catalogue, and we can prepare product lists for pharmacies, hardware stores, cosmetics, agro-vet and most of the other supported business types. Ask us when you buy and we will load it for you.',
  },
  {
    q: 'What happens if a payment fails or is delayed?',
    a: 'Your order stays in a pending state and the checkout page keeps checking for confirmation automatically. If M-Pesa declines the request, you will see the failure immediately and can retry with the same plan and duration.',
  },
];

const COMPARISON_ROWS = [
  { label: 'Users included', tier: 0, format: (p) => (p.max_branches >= 999 ? 'Unlimited' : `${p.max_users || 1} user${Number(p.max_users) > 1 ? 's' : ''}`) },
  { label: 'Branches', tier: 0, format: (p) => (Number(p.max_branches) >= 999 ? 'Unlimited' : `${p.max_branches || 1}`) },
  { label: 'Fast checkout & 80mm receipts', tier: 0 },
  { label: 'M-Pesa STK push & cash', tier: 0 },
  { label: 'Stock levels & re-order alerts', tier: 0 },
  { label: 'Customer records', tier: 0 },
  { label: 'Supplier management', tier: 1 },
  { label: 'Fast movers & daily collections', tier: 1 },
  { label: 'Multi-branch stock transfers', tier: 2 },
  { label: 'Full audit logs & expiry tracking', tier: 2 },
  { label: 'API keys & integrations', tier: 3 },
  { label: 'Priority support & onboarding', tier: 3 },
];

function mergePlan(plan) {
  const fallback = PLANS.find((item) => item.id === plan?.id || item.tier === plan?.tier) || {};
  return {
    ...fallback,
    ...plan,
    features: Array.isArray(plan?.features) && plan.features.length ? plan.features : fallback.features || [],
    supported_platforms: plan?.supported_platforms?.length
      ? plan.supported_platforms
      : fallback.supported_platforms || [],
  };
}

function mergeBusinessType(type) {
  const fallback = BUSINESS_TYPES.find((item) => item.slug === type?.slug) || {};
  return { ...fallback, ...type };
}

function PlatformIcon({ name, size = 26 }) {
  const Icon = name === 'windows' ? Monitor : name === 'linux' ? Terminal : Cloud;
  return <Icon size={size} strokeWidth={1.8} />;
}

function FeatureCard({ feature }) {
  const Icon = feature.icon;
  return (
    <article className="feature-card">
      <div className="feature-icon">
        <Icon size={23} strokeWidth={1.9} />
      </div>
      <span className="feature-tag">{feature.tag}</span>
      <h3>{feature.title}</h3>
      <p>{feature.description}</p>
    </article>
  );
}

function FaqItem({ item, open, onToggle }) {
  return (
    <div className={`faq-item ${open ? 'faq-item-open' : ''}`}>
      <button className="faq-question" onClick={onToggle} aria-expanded={open}>
        <span>{item.q}</span>
        <span className="faq-chevron">
          <ChevronDown size={19} />
        </span>
      </button>
      {open && <div className="faq-answer">{item.a}</div>}
    </div>
  );
}

export default function Landing() {
  const [businessTypes, setBusinessTypes] = useState(BUSINESS_TYPES);
  const [plans, setPlans] = useState(PLANS);
  const [duration, setDuration] = useState(12);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/business-types'), api.get('/plans')])
      .then(([typesResponse, plansResponse]) => {
        if (!active) return;
        const types = typesResponse?.data;
        const livePlans = plansResponse?.data;
        if (Array.isArray(types) && types.length) setBusinessTypes(types.map(mergeBusinessType));
        if (Array.isArray(livePlans) && livePlans.length) setPlans(livePlans.map(mergePlan));
      })
      .catch(() => {
        /* The offline reference data above keeps the page complete in preview. */
      });
    return () => {
      active = false;
    };
  }, []);

  const sortedPlans = [...plans].sort((a, b) => (a.monthly_price || 0) - (b.monthly_price || 0));
  const tierIndex = (plan) => {
    const tier = String(plan?.tier || '').toLowerCase();
    return { starter: 0, standard: 1, pro: 2, enterprise: 3 }[tier] ?? 0;
  };

  return (
    <>
      {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="hero" id="top">
        <div className="hero-glow hero-glow-one" aria-hidden="true" />
        <div className="hero-glow hero-glow-two" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-pill">
              <span className="pill-dot" /> Built in Kenya · Trusted by growing businesses
            </span>
            <h1>
              The complete POS built for <span className="gradient-text">African businesses</span>
            </h1>
            <p className="hero-subtitle">
              Sell faster with M-Pesa-first checkout, real-time stock control and multi-branch
              visibility. ElytePOS works offline on Windows and Linux, or fully online in your
              browser — with an instant licence the moment you pay.
            </p>
            <div className="hero-actions">
              <Link to="/checkout" className="btn btn-primary btn-lg">
                Buy ElytePOS <ArrowRight size={18} />
              </Link>
              <a href="#how-it-works" className="btn btn-outline-light btn-lg">
                <Play size={16} /> See how it works
              </a>
            </div>
            <div className="hero-assurances">
              <span><Check size={15} /> Pay with M-Pesa</span>
              <span><Check size={15} /> Instant licence</span>
              <span><Check size={15} /> No setup fees</span>
            </div>
          </div>

          <div className="hero-visual" aria-label="ElytePOS checkout screen preview">
            <div className="pos-window">
              <div className="pos-window-bar">
                <span className="window-dots"><i /><i /><i /></span>
                <span className="window-title">ElytePOS · Checkout</span>
                <span className="window-status">● Online</span>
              </div>
              <div className="pos-window-body">
                <div className="pos-topbar">
                  <div>
                    <small>Current sale</small>
                    <strong>#SAL-2048</strong>
                  </div>
                  <span className="pos-chip">M-Pesa ready</span>
                </div>
                <div className="pos-items">
                  <div className="pos-item">
                    <span className="pos-item-icon"><Boxes size={15} /></span>
                    <span className="pos-item-name">Coca-Cola 500ml <small>x 6</small></span>
                    <strong>KSh 1,500</strong>
                  </div>
                  <div className="pos-item">
                    <span className="pos-item-icon"><PackageCheck size={15} /></span>
                    <span className="pos-item-name">Maize flour 2kg <small>x 2</small></span>
                    <strong>KSh 680</strong>
                  </div>
                  <div className="pos-item">
                    <span className="pos-item-icon"><Receipt size={15} /></span>
                    <span className="pos-item-name">Cooking oil 1L <small>x 1</small></span>
                    <strong>KSh 520</strong>
                  </div>
                </div>
                <div className="pos-totals">
                  <div><span>Subtotal</span><span>KSh 2,700</span></div>
                  <div><span>VAT (8%)</span><span>KSh 216</span></div>
                  <div className="pos-total-line"><span>Total</span><strong>KSh 2,916</strong></div>
                </div>
                <div className="pos-pay">
                  <span><Smartphone size={16} /> M-Pesa STK</span>
                  <span className="pos-pay-action">Charge <ArrowRight size={14} /></span>
                </div>
              </div>
            </div>
            <div className="hero-float hero-float-one">
              <span className="float-icon success"><Check size={17} /></span>
              <div><strong>M-Pesa received</strong><small>KSh 2,916 · just now</small></div>
            </div>
            <div className="hero-float hero-float-two">
              <span className="float-icon amber"><TrendingUp size={17} /></span>
              <div><strong>Today’s collections</strong><small>KSh 48,320 · 63 sales</small></div>
            </div>
          </div>
        </div>

        <div className="container">
          <div className="trust-strip">
            <div className="trust-item"><CircleDollarSign size={20} /><span>Prices in <strong>KES</strong></span></div>
            <div className="trust-item"><Smartphone size={20} /><span><strong>M-Pesa</strong> STK push built in</span></div>
            <div className="trust-item"><Monitor size={20} /><span><strong>Windows · Linux · Cloud</strong></span></div>
            <div className="trust-item"><Award size={20} /><span><strong>105+ Kenyan products</strong> ready to load</span></div>
          </div>
        </div>
      </section>

      {/* ───────────────────── Problem / solution ───────────────────── */}
      <section className="section section-problem" id="why">
        <div className="container problem-grid">
          <div>
            <span className="eyebrow">The reality on the ground</span>
            <h2>Selling hard shouldn’t mean working blind.</h2>
            <p className="lead">
              Too many Kenyan businesses lose money in the small gaps between a sale, a payment and
              the stock on the shelf. ElytePOS closes those gaps.
            </p>
            <div className="problem-list">
              <div className="problem-row"><span><X size={16} /></span><p>Cash sales that never make it into the books</p></div>
              <div className="problem-row"><span><X size={16} /></span><p>Stock-outs discovered only when a customer asks</p></div>
              <div className="problem-row"><span><X size={16} /></span><p>End-of-day counting that takes an hour</p></div>
              <div className="problem-row"><span><X size={16} /></span><p>Branches that cannot see each other’s stock</p></div>
            </div>
          </div>
          <div className="solution-panel">
            <span className="eyebrow eyebrow-light">With ElytePOS</span>
            <h3>One till. One truth. Every day.</h3>
            <div className="solution-list">
              <div className="solution-row"><span><Check size={16} /></span><p>Every M-Pesa and cash payment captured automatically</p></div>
              <div className="solution-row"><span><Check size={16} /></span><p>Re-order alerts before your best seller runs out</p></div>
              <div className="solution-row"><span><Check size={16} /></span><p>Daily collections ready the moment you close</p></div>
              <div className="solution-row"><span><Check size={16} /></span><p>All branches visible from one dashboard</p></div>
            </div>
            <Link to="/checkout" className="btn btn-emerald btn-sm">
              Start selling smarter <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ───────────────────── Features ───────────────────── */}
      <section className="section" id="features">
        <div className="container">
          <SectionHeading
            eyebrow="Everything in one system"
            title="Powerful features, simple enough to use on day one"
            description="From the first item scanned to the last shilling reconciled, ElytePOS gives you the tools a modern Kenyan business needs — without the enterprise price tag."
          />
          <div className="feature-grid">
            {FEATURES.map((feature) => (
              <FeatureCard key={feature.title} feature={feature} />
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Business types ───────────────────── */}
      <section className="section section-tint" id="business-types">
        <div className="container">
          <SectionHeading
            eyebrow="Built for your kind of business"
            title="Ready-made setups for 11 business types"
            description="We have already configured the categories, workflow and reports for the industries we serve. Pick yours at checkout and start with a catalogue that makes sense."
          />
          <div className="business-grid">
            {businessTypes.map((type) => (
              <article key={type.slug || type.name} className="business-card">
                <div className="business-icon">
                  <BusinessTypeIcon slug={type.slug} icon={type.icon} size={25} />
                </div>
                <h3>{type.shortName || type.name}</h3>
                <p>{type.description}</p>
                {type.slug === 'wines-spirits' && (
                  <span className="catalogue-badge"><Star size={12} /> Catalogue included</span>
                )}
              </article>
            ))}
          </div>
          <p className="section-footnote">
            Not on the list? Choose <strong>General &amp; Other</strong> — every product, category and report is configurable.
          </p>
        </div>
      </section>

      {/* ───────────────────── Platforms ───────────────────── */}
      <section className="section" id="platforms">
        <div className="container">
          <SectionHeading
            eyebrow="Choose how you run it"
            title="Three platforms. The same great ElytePOS."
            description="Your licence works with the platform you choose at checkout. Move between desktop and hosted online whenever your business changes."
          />
          <div className="platform-grid">
            {PLATFORMS.map((platform) => (
              <article key={platform.id} className={`platform-card ${platform.id === 'online' ? 'platform-card-featured' : ''}`}>
                <div className="platform-head">
                  <div className="platform-icon"><PlatformIcon name={platform.id} /></div>
                  {platform.id === 'online' && <span className="platform-badge">Zero install</span>}
                </div>
                <h3>{platform.name}</h3>
                <p className="platform-tagline">{platform.tagline}</p>
                <p className="platform-description">{platform.description}</p>
                <ul className="check-list">
                  {platform.points.map((point) => (
                    <li key={point}><Check size={15} /> {point}</li>
                  ))}
                </ul>
                <Link to="/checkout" className="platform-link">
                  Choose {platform.short} <ArrowUpRight size={15} />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── How it works ───────────────────── */}
      <section className="section section-tint" id="how-it-works">
        <div className="container">
          <SectionHeading
            eyebrow="How it works"
            title="From checkout to checkout counter in four steps"
            description="No procurement process, no waiting for a sales visit. Buy, pay and start trading — often within the same afternoon."
          />
          <div className="steps-grid">
            {STEPS.map((step, index) => (
              <article key={step.number} className="step-card">
                <span className="step-number">{step.number}</span>
                <div className="step-icon"><step.icon size={25} /></div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                {index < STEPS.length - 1 && <span className="step-arrow" aria-hidden="true"><ArrowRight size={18} /></span>}
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Pricing ───────────────────── */}
      <section className="section" id="pricing">
        <div className="container">
          <SectionHeading
            eyebrow="Simple, transparent pricing"
            title="Pay monthly. Save when you commit."
            description="Every plan includes M-Pesa payments, stock control, reporting and support. Choose a longer term and the discount is applied instantly — no hidden fees, no setup charges."
          />

          <div className="duration-toggle" role="group" aria-label="Billing duration">
            {DURATIONS.map((option) => (
              <button
                key={option.months}
                className={`duration-option ${duration === option.months ? 'duration-option-active' : ''}`}
                onClick={() => setDuration(option.months)}
                aria-pressed={duration === option.months}
              >
                <strong>{option.label}</strong>
                <span>{option.badge || 'Standard rate'}</span>
              </button>
            ))}
          </div>

          <div className="pricing-grid">
            {sortedPlans.map((plan) => {
              const total = priceFor(plan.monthly_price, duration);
              const monthlyEquivalent = Math.round(total / duration);
              return (
                <article key={plan.id} className={`pricing-card ${plan.popular ? 'pricing-card-popular' : ''}`}>
                  {plan.popular && <span className="pricing-ribbon"><Star size={12} /> Most popular</span>}
                  <h3>{plan.name}</h3>
                  <p className="pricing-description">{plan.description}</p>
                  <div className="pricing-price">
                    <strong>{formatKES(total)}</strong>
                    <span>for {duration} month{duration > 1 ? 's' : ''}</span>
                  </div>
                  <div className="pricing-monthly">
                    ≈ {formatKES(monthlyEquivalent)}/month
                    {discountFor(duration) > 0 && <em> · {Math.round(discountFor(duration) * 100)}% off</em>}
                  </div>
                  <Link to="/checkout" className={`btn ${plan.popular ? 'btn-primary' : 'btn-outline'} pricing-cta`}>
                    Choose {plan.name} <ArrowRight size={16} />
                  </Link>
                  <ul className="pricing-features">
                    {(plan.features || []).map((feature) => (
                      <li key={feature}><Check size={15} /> {feature}</li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          <div className="comparison-wrap">
            <div className="comparison-head">
              <h3>Compare every plan</h3>
              <p>A quick view of what is included at each tier.</p>
            </div>
            <div className="table-scroll">
              <table className="data-table comparison-table">
                <thead>
                  <tr>
                    <th>What’s included</th>
                    {sortedPlans.map((plan) => (
                      <th key={plan.id}>{plan.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="comparison-price-row">
                    <td>Monthly price</td>
                    {sortedPlans.map((plan) => (
                      <td key={plan.id}><strong>{formatKES(plan.monthly_price)}</strong></td>
                    ))}
                  </tr>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      {sortedPlans.map((plan) => {
                        const included = tierIndex(plan) >= row.tier;
                        const text = row.format ? row.format(plan) : null;
                        return (
                          <td key={plan.id}>
                            {row.format ? (
                              <span>{text}</span>
                            ) : included ? (
                              <span className="cell-yes"><Check size={16} /> Included</span>
                            ) : (
                              <span className="cell-no"><X size={14} /> —</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────────── M-Pesa, licensing, security ───────────────────── */}
      <section className="section section-dark" id="trust">
        <div className="container">
          <SectionHeading
            eyebrow="Payments, licences and peace of mind"
            title="Built for the way business is actually done here"
            description="Mobile money first, licensed properly, and with the security controls a growing business needs."
            light
          />
          <div className="trust-cards">
            <article className="trust-card">
              <div className="trust-card-icon"><CreditCard size={24} /></div>
              <h3>M-Pesa STK push at the till</h3>
              <p>
                Your customer approves the payment on their phone and the sale is marked paid
                automatically. Cash, card and M-Pesa all reconcile into one daily collections
                report. Bring your own Paybill or Till — credentials are managed in the client portal.
              </p>
              <span className="trust-chip">Daraja STK push · sandbox &amp; production</span>
            </article>
            <article className="trust-card">
              <div className="trust-card-icon"><KeyRound size={24} /></div>
              <h3>Instant, transparent licensing</h3>
              <p>
                Payment confirmation creates your licence immediately. Each licence records its
                plan, business type, platform, duration, amount and machine. You get expiry
                reminders at 7, 3 and 1 days, plus clear renewal steps — no surprise suspensions.
              </p>
              <span className="trust-chip">Licence key issued on payment</span>
            </article>
            <article className="trust-card">
              <div className="trust-card-icon"><Lock size={24} /></div>
              <h3>Secure by design</h3>
              <p>
                HTTPS everywhere, hashed passwords and role-based access keep your data protected.
                Every price change, refund, void and stock adjustment is written to an audit log,
                and hosted customers benefit from managed backups.
              </p>
              <span className="trust-chip">Audit logs · backups · role control</span>
            </article>
          </div>
          <div className="integration-strip">
            <span><Smartphone size={17} /> M-Pesa</span>
            <span><Globe2 size={17} /> Hosted online</span>
            <span><Monitor size={17} /> Windows app</span>
            <span><Terminal size={17} /> Linux app</span>
            <span><FileText size={17} /> 80mm receipts</span>
            <span><Database size={17} /> Local backups</span>
            <span><Bell size={17} /> Expiry reminders</span>
            <span><Headphones size={17} /> Local support</span>
          </div>
        </div>
      </section>

      {/* ───────────────────── FAQ ───────────────────── */}
      <section className="section" id="faq">
        <div className="container faq-layout">
          <div className="faq-intro">
            <SectionHeading
              align="left"
              eyebrow="Questions, answered"
              title="Everything you need to know before you buy"
              description="Still stuck? Call or WhatsApp us on 0729161741 and a real person will help you choose the right setup."
            />
            <div className="faq-contact">
              <div><Headphones size={20} /><span><strong>Talk to a human</strong><small>0729161741</small></span></div>
              <div><Globe2 size={20} /><span><strong>Visit us</strong><small>elytesol.com</small></span></div>
            </div>
          </div>
          <div className="faq-list">
            {FAQS.map((item, index) => (
              <FaqItem
                key={item.q}
                item={item}
                open={openFaq === index}
                onToggle={() => setOpenFaq(openFaq === index ? -1 : index)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Final CTA ───────────────────── */}
      <section className="final-cta">
        <div className="container final-cta-inner">
          <div className="final-cta-glow" aria-hidden="true" />
          <span className="eyebrow eyebrow-light">Ready when you are</span>
          <h2>Your counter is waiting. Let’s get you selling.</h2>
          <p>
            Choose your business type, pay with M-Pesa and have your ElytePOS licence in minutes.
            No installation headaches, no long contracts — just a better way to run your shop.
          </p>
          <div className="hero-actions">
            <Link to="/checkout" className="btn btn-light btn-lg">
              Buy ElytePOS <ArrowRight size={18} />
            </Link>
            <a href="tel:+254729161741" className="btn btn-outline-light btn-lg">
              Call 0729161741
            </a>
          </div>
          <div className="final-cta-trust">
            <BadgeCheck size={16} /> Instant licence <span>·</span>
            <ShieldCheck size={16} /> Secure M-Pesa checkout <span>·</span>
            <Layers size={16} /> 11 business setups
          </div>
        </div>
      </section>
    </>
  );
}
