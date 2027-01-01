import { whatsappUrl } from '../api.js';
import { Icon } from './Icons.jsx';

export default function Footer({ store, businessName, categories, navigate, onTrackPrompt }) {
  const waLink = whatsappUrl(store?.whatsapp_number || store?.phone, `Hello ${businessName}, I need help with an order.`);

  return (
    <footer className="store-footer">
      <div className="store-container store-footer-grid">
        <div className="store-footer-col store-footer-brand">
          <div className="store-footer-logo">
            {store?.logo_url ? (
              <img src={store.logo_url} alt={businessName} />
            ) : (
              <span>{businessName.charAt(0).toUpperCase()}</span>
            )}
            <strong>{businessName}</strong>
          </div>
          <p>{store?.tagline || store?.about || 'Quality products, simple online ordering and reliable local delivery.'}</p>
          {waLink && (
            <a className="store-footer-wa" href={waLink} target="_blank" rel="noreferrer">
              <Icon name="whatsapp" size={15} /> Chat with us on WhatsApp
            </a>
          )}
        </div>

        <div className="store-footer-col">
          <h3>Shop</h3>
          <button type="button" onClick={() => navigate('/store/shop')}>All products</button>
          {(categories || []).slice(0, 5).map((category) => (
            <button key={category.id} type="button" onClick={() => navigate(`/store/shop?category=${encodeURIComponent(category.id)}`)}>
              {category.name}
            </button>
          ))}
          <button type="button" onClick={() => navigate('/store/shop?wishlist=1')}>My wishlist</button>
        </div>

        <div className="store-footer-col">
          <h3>Customer care</h3>
          <button type="button" onClick={() => navigate('/store/orders')}>My orders</button>
          <button type="button" onClick={onTrackPrompt}>Track an order</button>
          <button type="button" onClick={() => navigate('/store/cart')}>View cart</button>
          <button type="button" onClick={() => navigate('/store/about')}>About us</button>
          <button type="button" onClick={() => navigate('/store/contact')}>Contact us</button>
        </div>

        <div className="store-footer-col">
          <h3>Get in touch</h3>
          {store?.address && <span className="store-footer-contact"><Icon name="pin" size={14} /> {store.address}</span>}
          {store?.phone && (
            <a className="store-footer-contact" href={`tel:${String(store.phone).replace(/\s/g, '')}`}>
              <Icon name="phone" size={14} /> {store.phone}
            </a>
          )}
          {store?.email && (
            <a className="store-footer-contact" href={`mailto:${store.email}`}>
              <Icon name="mail" size={14} /> {store.email}
            </a>
          )}
          {(store?.mpesa_paybill || store?.mpesa_till) && (
            <span className="store-footer-contact"><Icon name="card" size={14} /> M-Pesa accepted</span>
          )}
        </div>
      </div>

      <div className="store-container store-footer-badges">
        <span className="store-badge"><Icon name="truck" size={15} /> Local delivery</span>
        <span className="store-badge"><Icon name="card" size={15} /> M-Pesa &amp; Cash on delivery</span>
        <span className="store-badge"><Icon name="shield" size={15} /> Secure ordering</span>
        <span className="store-badge"><Icon name="whatsapp" size={15} /> WhatsApp support</span>
      </div>

      <div className="store-container store-footer-bottom">
        <small>© {new Date().getFullYear()} {businessName}. All rights reserved.</small>
        <small>Powered by ElytePOS</small>
      </div>
    </footer>
  );
}
