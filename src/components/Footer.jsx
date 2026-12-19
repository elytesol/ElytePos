import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe2, Mail, MapPin, Phone } from 'lucide-react';
import { Brand } from './Navbar';

const PRODUCT_LINKS = [
  { label: 'Features', to: '/#features' },
  { label: 'Platforms', to: '/#platforms' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'Frequently asked questions', to: '/#faq' },
];

const COMPANY_LINKS = [
  { label: 'Mini-supermarkets', to: '/#business-types' },
  { label: 'Pharmacies', to: '/#business-types' },
  { label: 'Wines & Spirits', to: '/#business-types' },
  { label: 'Hardware stores', to: '/#business-types' },
  { label: 'All industries', to: '/#business-types' },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div className="footer-brand-col">
          <Brand light />
          <p className="footer-copy">
            A complete point-of-sale, stock and licensing platform designed in Kenya for the way
            African businesses actually sell — fast, mobile-money-first and reliable.
          </p>
          <div className="footer-contact">
            <a href="https://elytesol.com" target="_blank" rel="noreferrer">
              <Globe2 size={16} /> elytesol.com <ArrowUpRight size={13} />
            </a>
            <a href="tel:+254729161741">
              <Phone size={16} /> 0729161741
            </a>
            <a href="mailto:hello@elytesol.com">
              <Mail size={16} /> hello@elytesol.com
            </a>
            <span>
              <MapPin size={16} /> Nairobi, Kenya
            </span>
          </div>
        </div>

        <div className="footer-col">
          <h4>Product</h4>
          {PRODUCT_LINKS.map((link) => (
            <Link key={link.label} to={link.to}>
              {link.label}
            </Link>
          ))}
        </div>

        <div className="footer-col">
          <h4>Built for</h4>
          {COMPANY_LINKS.map((link) => (
            <Link key={link.label} to={link.to}>
              {link.label}
            </Link>
          ))}
        </div>

        <div className="footer-col">
          <h4>Get started</h4>
          <Link to="/checkout">Buy ElytePOS</Link>
          <Link to="/login">Client login</Link>
          <Link to="/register">Create an account</Link>
          <Link to="/dashboard">Client portal</Link>
          <Link to="/admin">Admin portal</Link>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} ElyteSol Technologies. All rights reserved.</span>
        <span className="footer-note">
          Made in Kenya <span aria-hidden="true">🇰🇪</span> · M-Pesa powered · KES pricing
        </span>
      </div>
    </footer>
  );
}
