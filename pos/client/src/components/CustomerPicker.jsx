import { useEffect, useRef, useState } from 'react';
import { Search, UserRound, X } from 'lucide-react';
import { api, formatMoney } from '../api';

export default function CustomerPicker({ value, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api.get('/customers', { search: query, limit: 10 })
        .then((res) => { if (active) setResults(res.data || []); })
        .catch(() => { if (active) setResults([]); })
        .finally(() => { if (active) setLoading(false); });
    }, 220);
    return () => { active = false; clearTimeout(timer); };
  }, [query, open]);

  return (
    <div className="customer-picker" ref={rootRef}>
      {value ? (
        <div className="selected-customer">
          <UserRound size={17} />
          <div>
            <strong>{value.name}</strong>
            <span>{value.phone ? `${value.phone} · ` : ''}{formatMoney(value.lifetime_value || 0)} lifetime</span>
          </div>
          <button type="button" className="icon-button" onClick={() => onSelect(null)} aria-label="Remove customer">
            <X size={16} />
          </button>
        </div>
      ) : (
        <>
          <div className="input-with-icon">
            <Search size={16} />
            <input
              value={query}
              placeholder="Search customer by name or phone…"
              onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
            />
          </div>
          {open && (
            <div className="customer-results">
              {loading && <div className="customer-result muted">Searching…</div>}
              {!loading && results.length === 0 && <div className="customer-result muted">No customers found</div>}
              {!loading && results.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  className="customer-result"
                  onClick={() => { onSelect(customer); setOpen(false); setQuery(''); }}
                >
                  <strong>{customer.name}</strong>
                  <span>{customer.phone || 'No phone'} · {formatMoney(customer.lifetime_value || 0)}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
