import { useEffect, useState } from 'react';
import { Download, Filter, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api, formatMoney } from '../api';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { StockBadge } from '../components/Badges';
import ImportOpeningStock from '../components/ImportOpeningStock';

const EMPTY_FORM = {
  sku: '', barcode: '', name: '', category_id: '', supplier_id: '', unit: 'pcs',
  cost_price: '0', selling_price: '0', stock_quantity: '0', reorder_level: '0',
  reorder_quantity: '0', track_stock: true, is_active: true, description: ''
};

const NUMERIC_FIELDS = ['cost_price', 'selling_price', 'stock_quantity', 'reorder_level', 'reorder_quantity'];

export default function Products() {
  const toast = useToast();
  const { has } = useAuth();
  const { branchId } = useBranch();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = () => {
    let active = true;
    setLoading(true);
    api.get('/products', {
      search,
      category_id: categoryId || undefined,
      low_stock: lowStock ? true : undefined,
      page,
      limit: 12
    })
      .then((res) => {
        if (!active) return;
        setData(res.data || []);
        setPagination(res.pagination || { page, pages: 1, total: 0 });
      })
      .catch((err) => toast.error(err.message))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  useEffect(() => { load(); }, [search, categoryId, lowStock, page]);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data || [])).catch(() => {});
    api.get('/suppliers').then((res) => setSuppliers(res.data || [])).catch(() => {});
  }, []);

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      sku: product.sku || '', barcode: product.barcode || '', name: product.name || '',
      category_id: product.category_id || '', supplier_id: product.supplier_id || '',
      unit: product.unit || 'pcs', cost_price: String(product.cost_price ?? 0),
      selling_price: String(product.selling_price ?? 0), stock_quantity: String(product.stock_quantity ?? 0),
      reorder_level: String(product.reorder_level ?? 0), reorder_quantity: String(product.reorder_quantity ?? 0),
      track_stock: Boolean(product.track_stock), is_active: Boolean(product.is_active),
      description: product.description || ''
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.sku.trim() || !(Number(form.selling_price) >= 0)) {
      toast.error('Name, SKU and selling price are required');
      return;
    }
    const payload = { ...form };
    NUMERIC_FIELDS.forEach((field) => { payload[field] = Number(form[field]) || 0; });
    payload.category_id = form.category_id ? Number(form.category_id) : null;
    payload.supplier_id = form.supplier_id ? Number(form.supplier_id) : null;
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/products', payload);
        toast.success('Product created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!deactivating) return;
    try {
      const res = await api.del(`/products/${deactivating.id}`);
      toast.success(res.message || 'Product deactivated');
      setDeactivating(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Products</h1><p className="muted">Manage your catalogue, pricing and stock levels.</p></div>
        <div className="row-actions">
          {has('products.write') && <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Download size={17} /> Import opening stock</button>}
          {has('products.write') && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New product</button>}
        </div>
      </div>

      <div className="card">
        <div className="filters-bar">
          <div className="input-with-icon search-input">
            <Search size={17} />
            <input value={search} placeholder="Search name, SKU or barcode…" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          </div>
          <div className="input-with-icon">
            <Filter size={16} />
            <select value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }}>
              <option value="">All categories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>
          <label className="check-inline">
            <input type="checkbox" checked={lowStock} onChange={(event) => { setLowStock(event.target.checked); setPage(1); }} />
            Low stock only
          </label>
        </div>

        {loading ? (
          <div className="panel-loading"><Spinner label="Loading products…" /></div>
        ) : data.length === 0 ? (
          <EmptyState icon={Filter} title="No products match" description="Adjust your filters or add a new product." />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th><th>Product</th><th>Category</th><th>Supplier</th>
                    <th>Cost</th><th>Price</th><th>Stock</th><th>Status</th><th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((product) => (
                    <tr key={product.id}>
                      <td className="mono">{product.sku}</td>
                      <td><strong>{product.name}</strong>{product.barcode && <small className="block muted">{product.barcode}</small>}</td>
                      <td>{product.category_name || '—'}</td>
                      <td>{product.supplier_name || '—'}</td>
                      <td>{formatMoney(product.cost_price)}</td>
                      <td><strong>{formatMoney(product.selling_price)}</strong></td>
                      <td><StockBadge quantity={product.stock_quantity} reorderLevel={product.reorder_level} trackStock={product.track_stock} /></td>
                      <td><span className={`badge ${product.is_active ? 'badge-success' : 'badge-muted'}`}>{product.is_active ? 'Active' : 'Inactive'}</span></td>
                      <td className="text-right">
                        <div className="row-actions">
                          {has('products.write') && <button className="btn btn-icon" title="Edit" onClick={() => openEdit(product)}><Pencil size={16} /></button>}
                          {has('products.delete') && product.is_active && (
                            <button className="btn btn-icon danger-icon" title="Deactivate" onClick={() => setDeactivating(product)}><Trash2 size={16} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...pagination} limit={12} onChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit product' : 'New product'}
        subtitle="Pricing, stock and supplier details"
        size="lg"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save product'}</button>
          </>
        }
      >
        <div className="form-grid">
          <label className="field"><span>Name *</span><input value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="e.g. Tusker 500ml" /></label>
          <label className="field"><span>SKU *</span><input value={form.sku} onChange={(event) => setField('sku', event.target.value)} placeholder="e.g. TUS-500" /></label>
          <label className="field"><span>Barcode</span><input value={form.barcode} onChange={(event) => setField('barcode', event.target.value)} /></label>
          <label className="field"><span>Unit</span><input value={form.unit} onChange={(event) => setField('unit', event.target.value)} placeholder="pcs, bottle, crate…" /></label>
          <label className="field"><span>Category</span><select value={form.category_id} onChange={(event) => setField('category_id', event.target.value)}><option value="">— None —</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="field"><span>Supplier</span><select value={form.supplier_id} onChange={(event) => setField('supplier_id', event.target.value)}><option value="">— None —</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
          <label className="field"><span>Cost price (KSh)</span><input type="number" min="0" step="0.01" value={form.cost_price} onChange={(event) => setField('cost_price', event.target.value)} /></label>
          <label className="field"><span>Selling price (KSh)</span><input type="number" min="0" step="0.01" value={form.selling_price} onChange={(event) => setField('selling_price', event.target.value)} /></label>
          <label className="field"><span>Stock quantity</span><input type="number" step="1" value={form.stock_quantity} onChange={(event) => setField('stock_quantity', event.target.value)} /></label>
          <label className="field"><span>Reorder level</span><input type="number" min="0" step="1" value={form.reorder_level} onChange={(event) => setField('reorder_level', event.target.value)} /></label>
          <label className="field"><span>Reorder quantity</span><input type="number" min="0" step="1" value={form.reorder_quantity} onChange={(event) => setField('reorder_quantity', event.target.value)} /></label>
          <div className="field checkbox-field">
            <label className="check-inline"><input type="checkbox" checked={form.track_stock} onChange={(event) => setField('track_stock', event.target.checked)} /> Track stock</label>
            <label className="check-inline"><input type="checkbox" checked={form.is_active} onChange={(event) => setField('is_active', event.target.checked)} /> Active</label>
          </div>
          <label className="field field-full"><span>Description</span><textarea rows={2} value={form.description} onChange={(event) => setField('description', event.target.value)} /></label>
        </div>
      </Modal>

      <ImportOpeningStock
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={load}
        branchId={branchId}
      />

      <ConfirmDialog
        open={Boolean(deactivating)}
        title="Deactivate product"
        message={`Deactivate “${deactivating?.name || ''}”? It will no longer be available for sale, but its history is kept.`}
        confirmLabel="Deactivate"
        danger
        onCancel={() => setDeactivating(null)}
        onConfirm={deactivate}
      />
    </div>
  );
}
