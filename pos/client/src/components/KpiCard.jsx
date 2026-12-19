import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

export default function KpiCard({ label, value, hint, icon: Icon, trend, tone = 'default' }) {
  const numericTrend = Number(trend);
  const hasTrend = trend !== undefined && trend !== null && trend !== '' && Number.isFinite(numericTrend);
  const positive = hasTrend && numericTrend >= 0;
  return (
    <div className={`kpi-card kpi-${tone}`}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && <span className="kpi-icon"><Icon size={19} /></span>}
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-hint">
        {hasTrend && (
          <span className={`trend ${positive ? 'trend-up' : 'trend-down'}`}>
            {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(numericTrend).toFixed(1)}%
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
}
