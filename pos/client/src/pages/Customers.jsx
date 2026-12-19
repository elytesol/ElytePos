import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UserRound } from 'lucide-react';
import { api, formatMoney } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { formatDate } from '../api';

const EMPTY_FORM = { name: '', phone: '', email: '', notes: '' };

export default function Customers() {
  const toast = useToast();
  const { has } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const load = () => {
    let active = true;
    setLoading(true);
    api.get('/customers', { search, page, limit: 15 })
      .then((res) => {
        if (!active) return;
        setData(res.data || []);
        setPagination(res.pagination || { page, pages: 1, total: 0 });
      })
      .catch((err) => toast.error(err.message))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  useEffect(() => { load(); }, [search, page]);

  const openNew = () => { setEditing(null); setForm({ ...EMPTY_FORM }); setModalOpen(true); };
  const openEdit = (customer) => {
    setEditing(customer);
    setForm({ name: customer.name || '', phone: customer.phone || '', email: customer.email || '', notes: customer.notes || '' });
    setModalOpen(true);
  };
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const save = async () => {
    if (!form.name.trim()) { toast.error('Customer name is required'); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/customers/${editing.id}`, form);
      else await api.post('/customers', form);
      toast.success(editing ? 'Customer updated' : 'Customer added');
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
      const res = await api.del(`/customers/${deleting.id}`);
      toast.success(res.message || 'Customer deleted');
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Customers</h1><p className="muted">Regulars, their contacts and purchase history.</p></div>
        {has('customers.write') && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New customer</button>}
      </div>

      <div className="card">
        <div className="filters-bar">
          <div className="input-with-icon search-input"><Search size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name or phone…" /></div>
        </div>
        {loading ? (
          <div className="panel-loading"><Spinner label="Loading customers…" /></div>
        ) : data.length === 0 ? (
          <EmptyState icon={UserRound} title="No customers found" description="Add customers to link them to sales." />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Visits</th><th>Lifetime value</th><th>Added</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {data.map((customer) => (
                    <tr key={customer.id}>
                      <td><strong>{customer.name}</strong>{customer.notes && <small className="block muted">{customer.notes}</small>}</td>
                      <td>{customer.phone || '—'}</td>
                      <td>{customer.email || '—'}</td>
                      <td>{customer.visits || 0}</td>
                      <td className="text-emerald"><strong>{formatMoney(customer.lifetime_value)}</strong></td>
                      <td>{formatDate(customer.created_at)}</td>
                      <td className="text-right">
                        <div className="row-actions">
                          {has('customers.write') && <button className="btn btn-icon" title="Edit" onClick={() => openEdit(customer)}><Pencil size={16} /></button>}
                          {has('customers.write') && <button className="btn btn-icon danger-icon" title="Delete" onClick={() => setDeleting(customer)}><Trash2 size={16} /></button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...pagination} limit={15} onChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit customer' : 'New customer'}
        size="md"
        footer={<><button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save customer'}</button></>}
      >
        <div className="form-grid">
          <label className="field field-full"><span>Name *</span><input value={form.name} onChange={(event) => setField('name', event.target.value)} /></label>
          <label className="field"><span>Phone</span><input value={form.phone} onChange={(event) => setField('phone', event.target.value)} /></label>
          <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} /></label>
          <label className="field field-full"><span>Notes</span><textarea rows={2} value={form.notes} onChange={(event) => setField('notes', event.target.value)} /></label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete customer"
        message={`Delete “${deleting?.name || ''}”? Customers with sales history cannot be deleted.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </div>
  );
}
