import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { api, formatDateTime } from '../api';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';

function ActionIcon({ action }) {
  const value = String(action || '').toUpperCase();
  let Icon = Activity;
  let tone = 'audit-icon-neutral';
  if (value.includes('DELETE') || value.includes('VOID') || value.includes('FAILED')) {
    Icon = Trash2;
    tone = 'audit-icon-danger';
  } else if (value.includes('CREATE') || value.includes('LOGIN') || value.includes('RECEIPT')) {
    Icon = Plus;
    tone = 'audit-icon-success';
  } else if (value.includes('UPDATE') || value.includes('CHANGE') || value.includes('ADJUST')) {
    Icon = Pencil;
    tone = 'audit-icon-info';
  } else if (value.includes('REFUND') || value.includes('RETURN')) {
    Icon = RotateCcw;
    tone = 'audit-icon-warning';
  } else if (value.includes('AUTH') || value.includes('PERMISSION')) {
    Icon = ShieldCheck;
    tone = 'audit-icon-info';
  }
  return <span className={`audit-action-icon ${tone}`}><Icon size={14} /></span>;
}

export default function AuditLogs() {
  const [filters, setFilters] = useState({ search: '', action: '', entity: '', from: '', to: '', from_time: '', to_time: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [actions, setActions] = useState([]);
  const [entities, setEntities] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/audit', { ...filters, page, limit: 15 })
      .then((res) => {
        if (!active) return;
        setData(Array.isArray(res?.data) ? res.data : []);
        setActions(Array.isArray(res?.actions) ? res.actions : []);
        setEntities(Array.isArray(res?.entities) ? res.entities : []);
        setPagination(res.pagination || { page, pages: 1, total: 0 });
        setError('');
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, page]);

  const setFilter = (field, value) => { setFilters((current) => ({ ...current, [field]: value })); setPage(1); };
  const clearFilters = () => { setFilters({ search: '', action: '', entity: '', from: '', to: '' }); setPage(1); };
  const hasFilters = Object.values(filters).some((value) => value !== '');

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Audit logs</h1>
          <p className="muted">Every important change, recorded.</p>
        </div>
      </div>

      <div className="audit-note">
        <Info size={17} />
        <span>Audit records show who did what and when — including sign-ins, sales, stock changes and account edits.</span>
      </div>

      <div className="card">
        <div className="filters-bar audit-filters">
          <div className="input-with-icon search-input">
            <Search size={16} />
            <input value={filters.search} onChange={(event) => setFilter('search', event.target.value)} placeholder="Search user, action, entity or details…" />
          </div>
          <select value={filters.action} onChange={(event) => setFilter('action', event.target.value)} aria-label="Filter by action">
            <option value="">All actions</option>
            {actions.map((action) => <option key={action} value={action}>{action}</option>)}
          </select>
          <select value={filters.entity} onChange={(event) => setFilter('entity', event.target.value)} aria-label="Filter by entity">
            <option value="">All entities</option>
            {entities.map((entity) => <option key={entity} value={entity}>{entity}</option>)}
          </select>
          <input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} aria-label="From date" />
          <input type="time" value={filters.from_time} onChange={(event) => setFilter('from_time', event.target.value)} aria-label="From time" />
          <input type="date" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} aria-label="To date" />
          <input type="time" value={filters.to_time} onChange={(event) => setFilter('to_time', event.target.value)} aria-label="To time" />
          {hasFilters && <button className="btn btn-ghost btn-sm" onClick={clearFilters}><RotateCcw size={14} /> Clear</button>}
        </div>

        {loading ? (
          <div className="panel-loading"><Spinner label="Loading audit logs…" /></div>
        ) : error ? (
          <EmptyState icon={AlertCircle} title="Could not load audit logs" description={error} />
        ) : data.length === 0 ? (
          <EmptyState icon={ScrollText} title="No matching records" description="Try changing your filters or date range." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="audit-table">
                <thead><tr><th>Date & time</th><th>User</th><th>Action</th><th>Entity</th><th>Entity ID</th><th>Details</th></tr></thead>
                <tbody>
                  {data.map((row) => (
                    <tr key={row.id}>
                      <td className="audit-date">{formatDateTime(row.created_at)}</td>
                      <td>
                        {row.username ? (
                          <strong className="inline-icon"><ShieldCheck size={13} /> {row.username}</strong>
                        ) : (
                          <span className="muted"><CheckCircle2 size={13} /> System</span>
                        )}
                      </td>
                      <td><span className="audit-action-cell"><ActionIcon action={row.action} /> {row.action}</span></td>
                      <td>{row.entity || '—'}</td>
                      <td className="mono">{row.entity_id || '—'}</td>
                      <td className="audit-details">{row.details || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...pagination} limit={15} onChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
