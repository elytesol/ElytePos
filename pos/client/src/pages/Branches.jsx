import { useEffect, useState } from 'react';
import { AlertTriangle, Building2, MapPin, Pencil, Phone, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, formatDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';

const EMPTY_FORM = { name: '', code: '', address: '', phone: '', is_active: true };

export default function Branches() {
  const toast = useToast();
  const { has } = useAuth();
  const { refresh: refreshBranchContext } = useBranch();
  const canWrite = has('branches.write');

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const load = () => {
    let active = true;
    setLoading(true);
    api.get('/branches')
      .then((res) => {
        if (!active) return;
        setData(Array.isArray(res?.data) ? res.data : []);
        setError('');
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  useEffect(() => { load(); }, []);

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const openEdit = (branch) => {
    setEditing(branch);
    setForm({
      name: branch.name || '',
      code: branch.code || '',
      address: branch.address || '',
      phone: branch.phone || '',
      is_active: Boolean(branch.is_active) || Boolean(branch.is_main)
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) { toast.error('Branch name is required'); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        is_active: form.is_active
      };
      if (editing) {
        await api.put(`/branches/${editing.id}`, payload);
        toast.success('Branch updated');
      } else {
        await api.post('/branches', payload);
        toast.success('Branch created');
      }
      setModalOpen(false);
      load();
      refreshBranchContext();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    if (deleting.is_main) { toast.error('The main branch cannot be deleted'); return; }
    try {
      const res = await api.del(`/branches/${deleting.id}`);
      toast.success(res.message || 'Branch deleted');
      setDeleting(null);
      load();
      refreshBranchContext();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Branches</h1>
          <p className="muted">Manage the locations that make up your business.</p>
        </div>
        <div className="row-actions">
          <button className="btn btn-secondary" onClick={load}><RefreshCw size={16} /> Refresh</button>
          {canWrite && <button className="btn btn-primary" onClick={openNew}><Plus size={16} /> New branch</button>}
        </div>
      </div>

      <div className="branch-warning">
        <AlertTriangle size={17} />
        <span>The main branch cannot be deactivated or deleted. Move users, sales and stock out of a branch before deleting it.</span>
      </div>

      <div className="card">
        {loading ? (
          <div className="panel-loading"><Spinner label="Loading branches…" /></div>
        ) : error ? (
          <EmptyState icon={AlertTriangle} title="Could not load branches" description={error} action={<button className="btn btn-secondary" onClick={load}><RefreshCw size={15} /> Try again</button>} />
        ) : data.length === 0 ? (
          <EmptyState icon={Building2} title="No branches yet" description="Add your first branch to get started." />
        ) : (
          <div className="table-wrap">
            <table className="branch-table">
              <thead>
                <tr><th>Name</th><th>Code</th><th>Type</th><th>Users</th><th>Stock units</th><th>Created</th><th>Status</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {data.map((branch) => (
                  <tr key={branch.id}>
                    <td>
                      <strong>{branch.name}</strong>
                      {(branch.address || branch.phone) && (
                        <small className="block muted">
                          {branch.address && <span className="inline-icon"><MapPin size={12} /> {branch.address}</span>}
                          {branch.address && branch.phone && ' · '}
                          {branch.phone && <span className="inline-icon"><Phone size={12} /> {branch.phone}</span>}
                        </small>
                      )}
                    </td>
                    <td className="mono">{branch.code || '—'}</td>
                    <td>{branch.is_main ? <span className="badge badge-info branch-badge-main">Main</span> : <span className="badge badge-muted">Branch</span>}</td>
                    <td>{branch.user_count ?? 0}</td>
                    <td>{branch.stock_units ?? 0}</td>
                    <td>{formatDate(branch.created_at)}</td>
                    <td><span className={`badge ${branch.is_active ? 'badge-success' : 'badge-danger'}`}>{branch.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="text-right">
                      <div className="row-actions">
                        {canWrite && <button className="btn btn-icon" title="Edit" onClick={() => openEdit(branch)}><Pencil size={16} /></button>}
                        {canWrite && !branch.is_main && (
                          <button className="btn btn-icon danger-icon" title="Delete" onClick={() => setDeleting(branch)}><Trash2 size={16} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'New branch'}
        subtitle="Location details and status"
        size="md"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save branch'}</button>
          </>
        }
      >
        <div className="form-grid">
          <label className="field"><span>Name *</span><input value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="e.g. Westlands" /></label>
          <label className="field"><span>Code</span><input value={form.code} onChange={(event) => setField('code', event.target.value)} placeholder="e.g. WST" /></label>
          <label className="field field-full"><span>Address</span><input value={form.address} onChange={(event) => setField('address', event.target.value)} /></label>
          <label className="field"><span>Phone</span><input value={form.phone} onChange={(event) => setField('phone', event.target.value)} /></label>
          <div className="field checkbox-field">
            <label className="check-inline">
              <input
                type="checkbox"
                checked={form.is_active}
                disabled={Boolean(editing?.is_main)}
                onChange={(event) => setField('is_active', event.target.checked)}
              />
              Active
            </label>
            {editing?.is_main && <small className="muted">The main branch must stay active.</small>}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete branch"
        message={`Delete “${deleting?.name || ''}”? This cannot be undone. The branch must have no users, sales or stock before it can be deleted.`}
        confirmLabel="Delete branch"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </div>
  );
}
