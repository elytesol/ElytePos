export function StockBadge({ quantity = 0, reorderLevel = 0, trackStock = true }) {
  if (!trackStock) return <span className="badge badge-muted">Untracked</span>;
  if (Number(quantity) <= 0) return <span className="badge badge-danger">Out of stock</span>;
  if (Number(quantity) <= Number(reorderLevel)) return <span className="badge badge-warning">Low · {quantity}</span>;
  return <span className="badge badge-success">{quantity}</span>;
}

export function StatusBadge({ status }) {
  const value = String(status || '').toUpperCase();
  const className = value === 'COMPLETED' || value === 'ACTIVE' ? 'badge-success'
    : value === 'VOIDED' || value === 'INACTIVE' || value === 'REFUNDED' ? 'badge-danger'
      : 'badge-muted';
  return <span className={`badge ${className}`}>{value.charAt(0) + value.slice(1).toLowerCase()}</span>;
}
