import { formatMoney, whatsappUrl } from '../api.js';
import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';

export default function AboutPage({ store, businessName, currency, navigate }) {
  const waLink = whatsappUrl(store?.whatsapp_number || store?.phone, `Hello ${businessName}, I have a question.`);
  const phoneHref = store?.phone ? `tel:${String(store.phone).replace(/\s/g, '')}` : '';

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'About & contact' }]} navigate={navigate} />
      <div className="store-container store-inner-page">
        <div className="store-about-hero">
          <span className="store-eyebrow">Our story</span>
          <h1>About {businessName}</h1>
          <p>{store?.tagline || 'Quality products, straightforward prices and dependable local delivery.'}</p>
        </div>

        <div className="store-about-page-grid">
          <section className="store-panel">
            <h2>Who we are</h2>
            <p className="store-about-body">
              {store?.about || `Welcome to ${businessName}. We bring our shelves online so you can browse live stock,
              choose your preferred portions and place an order in minutes — with M-Pesa or cash on delivery.`}
            </p>
            <div className="store-about-highlights">
              <div><Icon name="refresh" size={18} /><strong>Live stock</strong><small>What you see is what is available</small></div>
              <div><Icon name="truck" size={18} /><strong>Local delivery</strong><small>{Number(store?.delivery_fee) > 0 ? `${formatMoney(store.delivery_fee, currency)} flat delivery fee` : 'Delivery arranged to your address'}</small></div>
              <div><Icon name="card" size={18} /><strong>Flexible payment</strong><small>M-Pesa or cash on delivery</small></div>
              <div><Icon name="package" size={18} /><strong>Order tracking</strong><small>Follow every stage to your door</small></div>
            </div>
            <button type="button" className="store-primary-btn" onClick={() => navigate('/store/shop')}>
              Browse the shop <Icon name="arrow" size={16} />
            </button>
          </section>

          <section className="store-panel store-contact-panel">
            <h2>Contact &amp; support</h2>
            <p className="store-muted">Questions about a product or an existing order? Reach out and we will be glad to help.</p>
            <div className="store-contact-list">
              {store?.address && (
                <div><span className="store-contact-icon"><Icon name="pin" size={18} /></span><div><strong>Find us</strong><p>{store.address}</p></div></div>
              )}
              {phoneHref && (
                <div><span className="store-contact-icon"><Icon name="phone" size={18} /></span><div><strong>Phone</strong><p><a href={phoneHref}>{store.phone}</a></p></div></div>
              )}
              {waLink && (
                <div><span className="store-contact-icon"><Icon name="whatsapp" size={18} /></span><div><strong>WhatsApp</strong><p><a href={waLink} target="_blank" rel="noreferrer">Chat with our team</a></p></div></div>
              )}
              {store?.email && (
                <div><span className="store-contact-icon"><Icon name="mail" size={18} /></span><div><strong>Email</strong><p><a href={`mailto:${store.email}`}>{store.email}</a></p></div></div>
              )}
            </div>
            {waLink && (
              <a className="store-wa-btn store-wa-full" href={waLink} target="_blank" rel="noreferrer">
                <Icon name="whatsapp" size={17} /> Message us on WhatsApp
              </a>
            )}
            <div className="store-contact-links">
              <button type="button" className="store-ghost-btn" onClick={() => navigate('/store/orders')}>My orders</button>
              <button type="button" className="store-text-btn" onClick={() => navigate('/store/shop')}>Shop all products <Icon name="right" size={15} /></button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
