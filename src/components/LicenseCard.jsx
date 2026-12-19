import { CalendarDays, Cpu, Copy, KeyRound } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatDate, formatKES } from '../constants';
import { useToast } from './Toast';

export default function LicenseCard({ license, compact = false }) {
  const toast = useToast();
  if (!license) return null;

  const key = license.license_key || '—';
  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(key);
      toast.success('Licence key copied to clipboard.');
    } catch {
      toast.info('Select and copy the licence key manually.');
    }
  };

  return (
    <article className={`license-card ${compact ? 'license-card-compact' : ''}`}>
      <div className="license-card-top">
        <div className="license-card-icon">
          <KeyRound size={20} />
        </div>
        <div className="license-card-title">
          <h4>{license.plan_name || 'ElytePOS licence'}</h4>
          <StatusBadge status={license.status} />
        </div>
      </div>

      <button className="license-key-box" onClick={copyKey} title="Copy licence key">
        <code>{key}</code>
        <Copy size={15} />
      </button>

      <div className="license-card-meta">
        <span>
          <CalendarDays size={14} /> Expires {formatDate(license.expires_at)}
        </span>
        <span>
          <Cpu size={14} /> {license.machine_id ? `Machine ${license.machine_id}` : 'Not activated yet'}
        </span>
        <span className="license-card-price">
          {formatKES(license.amount)} · {license.duration_months || 1} month
          {Number(license.duration_months) === 1 ? '' : 's'}
        </span>
      </div>
    </article>
  );
}
