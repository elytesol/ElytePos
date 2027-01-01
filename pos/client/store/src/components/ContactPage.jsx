import { useState } from 'react';
import { formatMoney, whatsappUrl } from '../api.js';
import { Icon } from './Icons.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';

export default function ContactPage({ store, businessName, currency, navigate, onTrackPrompt }) {
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const waBase = store?.whatsapp_number || store?.phone;
  const waLink = whatsappUrl(waBase, `Hello ${businessName}, I have a question.`);
  const phoneHref = store?.phone ? `tel:${String(store.phone).replace(/\s/g, '')}` : '';

  const sendMessage = (event) => {
    event.preventDefault();
    if (!waBase) return;
    const text = `Hello ${businessName},\n${name ? `My name is ${name}. ` : ''}${message.trim()}`;
    window.open(whatsappUrl(waBase, text), '_blank', 'noopener,noreferrer');
    setMessage('');
  };

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/store' }, { label: 'Contact' }]} navigate={navigate} />
      <div className="store-container store-inner-page">
        <div className="store-about-hero">
          <span className="store-eyebrow">Get in touch</span>
          <h1>Contact {businessName}</h1>
          <p>Need help with an order, a product or delivery? Reach us directly on WhatsApp or phone.</p>
        </div>

        <div className="store-about-page-grid">
          <section className="store-panel">
            <h2>Reach us directly</h2>
            <p className="store-muted">Our team is ready to help you place an order, confirm payment or check a delivery.</p>
            <div className="store-contact-list">
              {store?.address && (
                <div><span className="store-contact-icon"><Icon name="pin" size={18} /></span><div><strong>Physical address</strong><p>{store.address}</p></div></div>
              )}
              {phoneHref && (
                <div><span className="store-contact-icon"><Icon name="phone" size={18} /></span><div><strong>Call us</strong><p><a href={phoneHref}>{store.phone}</a></p></div></div>
              )}
              {waLink && (
                <div><span className="store-contact-icon"><Icon name="whatsapp" size={18} /></span><div><strong>WhatsApp</strong><p><a href={waLink} target="_blank" rel="noreferrer">Start a chat with our team</a></p></div></div>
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
          </section>

          <section className="store-panel">
            <h2>Send us a WhatsApp message</h2>
            <p className="store-muted">Write your question below and we will open WhatsApp with your message ready to send.</p>
            <form onSubmit={sendMessage} className="store-form-stack">
              <label className="store-field">
                <span>Your name</span>
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Jane" />
              </label>
              <label className="store-field">
                <span>Your message *</span>
                <textarea rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="How can we help?" required />
              </label>
              <button type="submit" className="store-primary-btn" disabled={!waBase || !message.trim()}>
                <Icon name="whatsapp" size={17} /> Continue on WhatsApp
              </button>
            </form>

            <div className="store-contact-links">
              <button type="button" className="store-ghost-btn" onClick={() => navigate('/store/orders')}>My orders</button>
              <button type="button" className="store-text-btn" onClick={onTrackPrompt || (() => navigate('/store/orders'))}>Track an order <Icon name="right" size={15} /></button>
            </div>
          </section>
        </div>

        <section className="store-panel store-contact-faq">
          <h2>Delivery &amp; payment</h2>
          <div className="store-about-highlights">
            <div><Icon name="truck" size={18} /><strong>Local delivery</strong><small>{Number(store?.delivery_fee) > 0 ? `${formatMoney(store.delivery_fee, currency)} flat delivery fee` : 'Delivery arranged to your address'}</small></div>
            <div><Icon name="card" size={18} /><strong>M-Pesa</strong><small>{store?.mpesa_paybill ? `Paybill ${store.mpesa_paybill}` : store?.mpesa_till ? `Till ${store.mpesa_till}` : 'Paybill or till sent with your order'}</small></div>
            <div><Icon name="package" size={18} /><strong>Order updates</strong><small>Pending → Processing → Dispatched → Delivered, with WhatsApp updates</small></div>
          </div>
        </section>
      </div>
    </>
  );
}
