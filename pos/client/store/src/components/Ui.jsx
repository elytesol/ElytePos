import { Icon } from './Icons.jsx';
import { STATUS_LABELS } from '../themes.js';

export function SectionHeading({ eyebrow, title, text, action, navigate, to }) {
  return (
    <div className="store-section-head">
      <div>
        {eyebrow && <span className="store-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      {(action || to) && (
        <button type="button" className="store-section-link" onClick={() => (action ? action() : navigate?.(to))}>
          {action ? 'Explore' : 'View all'} <Icon name="arrow" size={15} />
        </button>
      )}
    </div>
  );
}

export function SkeletonGrid({ count = 8, layout = 'grid' }) {
  return (
    <div className={`store-product-grid ${layout === 'list' ? 'store-product-grid-list' : ''}`} aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }).map((_, index) => (
        <div className="store-skeleton-card" key={index}>
          <div className="store-skeleton-media" />
          <div className="store-skeleton-line short" />
          <div className="store-skeleton-line" />
          <div className="store-skeleton-line medium" />
          <div className="store-skeleton-row">
            <div className="store-skeleton-line price" />
            <div className="store-skeleton-btn" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon = 'search', title, text, actionLabel, onAction, children }) {
  return (
    <div className="store-panel store-empty-state">
      <span className="store-empty-icon"><Icon name={icon} size={28} /></span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
      {actionLabel && onAction && (
        <button type="button" className="store-primary-btn" onClick={onAction}>{actionLabel}</button>
      )}
    </div>
  );
}

export function StatusPill({ status }) {
  const key = String(status || 'pending').toLowerCase();
  return <span className={`store-status-pill status-${key}`}>{STATUS_LABELS[key] || status}</span>;
}

export function QtyStepper({ value, onChange, min = 1, max = 999, label = 'Quantity' }) {
  const current = Number(value) || min;
  const set = (next) => {
    const bounded = Math.max(min, Math.min(max, next));
    onChange(bounded);
  };
  return (
    <div className="store-qty" role="group" aria-label={label}>
      <button type="button" onClick={() => set(current - 1)} disabled={current <= min} aria-label={`Decrease ${label.toLowerCase()}`}>
        <Icon name="minus" size={14} />
      </button>
      <span aria-live="polite">{current}</span>
      <button type="button" onClick={() => set(current + 1)} disabled={current >= max} aria-label={`Increase ${label.toLowerCase()}`}>
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
}
