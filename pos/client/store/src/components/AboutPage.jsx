import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';

export default function AboutPage({ store, businessName, navigate }) {
  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'About us' }]} navigate={navigate} />
      <div className="store-container store-inner-page">
        <div className="store-about-hero">
          <span className="store-eyebrow">Our story</span>
          <h1>About {businessName}</h1>
          <p>{store?.tagline || 'Curated fashion, accessories and little luxuries, delivered with care.'}</p>
        </div>

        <div className="store-about-lookbook" aria-label="TenWi Boutique lookbook">
          <img src="/store/images/clothing-rack.jpg" alt="Curated clothing rail at TenWi Boutique" loading="lazy" />
          <img src="/store/images/accessories.jpg" alt="Boutique accessories edit" loading="lazy" />
          <img src="/store/images/model.jpg" alt="TenWi Boutique seasonal style" loading="lazy" />
        </div>

        <div className="store-about-page-grid">
          <section className="store-panel">
            <h2>A boutique built around your style</h2>
            <p className="store-about-body">
              {store?.about ||
                `${businessName} is a curated fashion boutique bringing together flattering dresses,
                everyday bags, footwear, jewellery and fragrances in one convenient online shop.
                Every piece in our collection is chosen for quality, fit and versatility — so getting
                dressed feels effortless.`}
            </p>
            <p className="store-about-body">
              Our online shop is connected directly to the boutique's live stock. What you see here is
              what is on our rails right now: no waiting for stock checks, no expired listings, and
              straightforward prices in Kenya Shillings.
            </p>
            <div className="store-about-highlights">
              <div><Icon name="store" size={18} /><strong>Curated edit</strong><small>Handpicked pieces, renewed each season</small></div>
              <div><Icon name="refresh" size={18} /><strong>Live availability</strong><small>Only items currently in stock are listed</small></div>
              <div><Icon name="truck" size={18} /><strong>Doorstep delivery</strong><small>Carefully packed and delivered to your address</small></div>
              <div><Icon name="card" size={18} /><strong>Easy payment</strong><small>M-Pesa or cash on delivery</small></div>
            </div>
            <div className="store-contact-links">
              <button type="button" className="store-primary-btn" onClick={() => navigate('/store/shop')}>
                Explore the collection <Icon name="arrow" size={16} />
              </button>
              <button type="button" className="store-text-btn" onClick={() => navigate('/store/contact')}>
                Get in touch <Icon name="right" size={15} />
              </button>
            </div>
          </section>

          <section className="store-panel store-about-values">
            <h2>How TenWi works</h2>
            <ol className="store-about-steps">
              <li><span>01</span><div><strong>Browse the edit</strong><p>Filter by category, price or style and view each piece up close with real photos and clear pricing.</p></div></li>
              <li><span>02</span><div><strong>Add to your bag</strong><p>Choose your favourites and review your basket at any time before checking out.</p></div></li>
              <li><span>03</span><div><strong>Pay your way</strong><p>Complete your order with M-Pesa or cash on delivery and receive your order number instantly.</p></div></li>
              <li><span>04</span><div><strong>Track to your door</strong><p>Follow your parcel from Pending to Delivered and chat with us on WhatsApp whenever you need.</p></div></li>
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
