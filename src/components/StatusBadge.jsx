const TONES = {
  paid: 'success',
  active: 'success',
  valid: 'success',
  configured: 'success',
  complete: 'success',
  approved: 'success',
  pending: 'warning',
  processing: 'warning',
  awaiting_payment: 'warning',
  unverified: 'warning',
  failed: 'danger',
  rejected: 'danger',
  suspended: 'danger',
  cancelled: 'muted',
  expired: 'muted',
  refunded: 'muted',
  trial: 'info',
};

function titleCase(value) {
  return String(value || 'unknown')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function StatusBadge({ status, children, dot = true }) {
  const key = String(status || '').toLowerCase();
  const tone = TONES[key] || 'muted';
  return (
    <span className={`status-badge status-${tone}`}>
      {dot && <span className="status-dot" aria-hidden="true" />}
      {children || titleCase(status)}
    </span>
  );
}
