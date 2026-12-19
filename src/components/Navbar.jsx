import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, LayoutGrid, Menu, X } from 'lucide-react';
import { useSiteAuth } from '../context/SiteAuthContext';

const LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'business-types', label: 'Businesses' },
  { id: 'platforms', label: 'Platforms' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'FAQ' },
];

export function Brand({ light = false }) {
  return (
    <Link to="/" className={`brand ${light ? 'brand-light' : ''}`} aria-label="ElytePOS home">
      <span className="brand-mark">
        <LayoutGrid size={19} strokeWidth={2.4} />
      </span>
      <span className="brand-text">
        Elyte<span>POS</span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { client, isAuthenticated } = useSiteAuth();
  const onLanding = location.pathname === '/';

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);

  const href = (id) => (onLanding ? `#${id}` : `/#${id}`);
  const dashboardPath = client?.role === 'admin' ? '/admin' : '/dashboard';

  return (
    <header className={`site-nav ${scrolled ? 'site-nav-scrolled' : ''}`}>
      <div className="container nav-inner">
        <Brand />

        <nav className={`nav-links ${open ? 'nav-links-open' : ''}`} aria-label="Main navigation">
          {LINKS.map((link) => (
            <a key={link.id} href={href(link.id)} className="nav-link" onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <div className="nav-mobile-actions">
            {isAuthenticated ? (
              <Link to={dashboardPath} className="btn btn-outline btn-sm">
                Dashboard
              </Link>
            ) : (
              <Link to="/login" className="btn btn-outline btn-sm">
                Log in
              </Link>
            )}
            <Link to="/checkout" className="btn btn-primary btn-sm">
              Buy ElytePOS <ArrowRight size={15} />
            </Link>
          </div>
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <Link to={dashboardPath} className="btn btn-ghost btn-sm nav-login">
              Dashboard
            </Link>
          ) : (
            <Link to="/login" className="btn btn-ghost btn-sm nav-login">
              Log in
            </Link>
          )}
          <Link to="/checkout" className="btn btn-primary btn-sm nav-buy">
            Buy ElytePOS <ArrowRight size={15} />
          </Link>
          <button
            className="nav-toggle"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
