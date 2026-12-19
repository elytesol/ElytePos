import { useEffect, useState } from 'react';
import { Mail, Pencil, Phone, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';

const EMPTY_FORM = {
  name: '', contact_person: '', phone: '', email: '', address: '', notes: '', is_active: true
};

export default function Suppliers() {
  const toast = useToast();
  const { has } = useAuth();
  const [search, setSearch] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const load = () => {
    let active = true;
    setLoading(true);
    api.get('/suppliers', { search })
      .then((res) => { if (active) setData(res.data || []); })
      .catch((err) => toast.error(err.message))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  useEffect(() => { load(); }, [search]);

  const openNew = () => { setEditing(null); setForm({ ...EMPTY_FORM }); setModalOpen(true); };
  const openEdit = (supplier) => {
    setEditing(supplier);
    setForm({
      name: supplier.name || '', contact_person: supplier.contact_person || '', phone: supplier.phone || '',
      email: supplier.email || '', address: supplier.address || '', notes: supplier.notes || '',
      is_active: Boolean(supplier.is_active)
    });
    setModalOpen(true);
  };
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const save = async () => {
    if (!form.name.trim()) { toast.error('Supplier name is required'); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/suppliers/${editing.id}`, form);
      else await api.post('/suppliers', form);
      toast.success(editing ? 'Supplier updated' : 'Supplier added');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      const res = await api.del(`/suppliers/${deleting.id}`);
      toast.success(res.message || 'Supplier deactivated');
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const filtered = data.filter((supplier) => (
    !search || `${supplier.name} ${supplier.contact_person || ''} ${supplier.phone || ''}`.toLowerCase().includes(search.toLowerCase())
  ));

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Suppliers</h1><p className="muted">Who supplies your stock and how to reach them.</p></div>
        {has('suppliers.write') && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New supplier</button>}
      </div>

      <div className="card">
        <div className="filters-bar">
          <div className="input-with-icon search-input"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search suppliers…" /></div>
        </div>
        {loading ? (
          <div className="panel-loading"><Spinner label="Loading suppliers…" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title="No suppliers found" description="Add a supplier to start tracking deliveries." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Supplier</th><th>Contact person</th><th>Phone</th><th>Email</th><th>Products</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {filtered.map((supplier) => (
                  <tr key={supplier.id}>
                    <td><strong>{supplier.name}</strong>{supplier.address && <small className="block muted">{supplier.address}</small>}</td>
                    <td>{supplier.contact_person || '—'}</td>
                    <td>{supplier.phone ? <span className="inline-icon"><Phone size={14} /> {supplier.phone}</span> : '—'}</td>
                    <td>{supplier.email ? <span className="inline-icon"><Mail size={14} /> {supplier.email}</span> : '—'}</td>
                    <td>{supplier.product_count || 0}</td>
                    <td><span className={`badge ${supplier.is_active ? 'badge-success' : 'badge-muted'}`}>{supplier.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="text-right">
                      <div className="row-actions">
                        {has('suppliers.write') && <button className="btn btn-icon" title="Edit" onClick={() => openEdit(supplier)}><Pencil size={16} /></button>}
                        {has('suppliers.write') && supplier.is_active && <button className="btn btn-icon danger-icon" title="Deactivate" onClick={() => setDeleting(supplier)}><Trash2 size={16} /></button>}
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
        title={editing ? 'Edit supplier' : 'New supplier'}
        size="md"
        footer={<><button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save supplier'}</button></>}
      >
        <div className="form-grid">
          <label className="field field-full"><span>Name *</span><input value={form.name} onChange={(event) => setField('name', event.target.value)} /></label>
          <label className="field"><span>Contact person</span><input value={form.contact_person} onChange={(event) => setField('contact_person', event.target.value)} /></label>
          <label className="field"><span>Phone</span><input value={form.phone} onChange={(event) => setField('phone', event.target.value)} /></label>
          <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} /></label>
          <label className="field"><span>Address</span><input value={form.address} onChange={(event) => setField('address', event.target.value)} /></label>
          <label className="field field-full"><span>Notes</span><textarea rows={2} value={form.notes} onChange={(event) => setField('notes', event.target.value)} /></label>
          <div className="field field-full"><label className="check-inline"><input type="checkbox" checked={form.is_active} onChange={(event) => setField('is_active', event.target.checked)} /> Active supplier</label></div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Deactivate supplier"
        message={`Deactivate “${deleting?.name || ''}”? Existing products keep their supplier record.`}
        confirmLabel="Deactivate"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </div>
  );
}
