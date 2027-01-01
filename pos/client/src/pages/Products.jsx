import { useEffect, useState } from 'react';
import { Download, Filter, ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  reorder_quantity: '0', track_stock: true, is_active: true, description: '',
  image_url: '', is_portioned: false, portions: []
};

const NUMERIC_FIELDS = ['cost_price', 'selling_price', 'stock_quantity', 'reorder_level', 'reorder_quantity'];

function parsePortions(value) {
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { return []; }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.slice(0, 10).map((portion) => ({
    name: String(portion?.name ?? ''),
    multiplier: String(portion?.multiplier ?? 1),
    price: portion?.price !== undefined && portion?.price !== null ? String(portion.price) : ''
  }));
}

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
      description: product.description || '',
      image_url: product.image_url || '',
      is_portioned: Boolean(product.is_portioned),
      portions: parsePortions(product.portions)
    });
    setModalOpen(true);
  };

  const updatePortion = (index, field, value) => {
    setForm((current) => ({
      ...current,
      portions: current.portions.map((portion, position) => (
        position === index ? { ...portion, [field]: value } : portion
      ))
    }));
  };

  const addPortion = () => {
    setForm((current) => ({
      ...current,
      portions: [...current.portions, { name: '', multiplier: '1', price: '' }]
    }));
  };

  const removePortion = (index) => {
    setForm((current) => ({
      ...current,
      portions: current.portions.filter((_, position) => position !== index)
    }));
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
    payload.image_url = String(form.image_url || '').trim();
    if (form.is_portioned) {
      const portions = form.portions.map((portion) => {
        const out = { name: String(portion.name || '').trim(), multiplier: Number(portion.multiplier) };
        if (portion.price !== '' && portion.price !== null && portion.price !== undefined) {
          out.price = Number(portion.price);
        }
        return out;
      });
      if (portions.length === 0 || portions.length > 10) {
        toast.error('Add between 1 and 10 portion options');
        return;
      }
      if (portions.some((portion) => !portion.name || !(portion.multiplier > 0) || (portion.price !== undefined && !(portion.price >= 0)))) {
        toast.error('Each portion needs a name, a positive multiplier, and an optional non-negative price');
        return;
      }
      payload.portions = portions;
    } else {
      payload.portions = [];
    }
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
          {has('products.write') && <Link className="btn btn-secondary" to="/product-images"><ImagePlus size={17} /> Bulk product photos</Link>}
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
          <label className="field field-full">
            <span>Product image URL</span>
            <input value={form.image_url} onChange={(event) => setField('image_url', event.target.value)} placeholder="https://example.com/dish.jpg or /images/dish.jpg" />
            <small className="muted">Optional. Displayed on POS product cards; a placeholder is shown when blank or unavailable.</small>
          </label>
        </div>

        <div className="portion-section permission-group">
          <div className="portion-header">
            <label className="check-inline">
              <input type="checkbox" checked={form.is_portioned} onChange={(event) => setField('is_portioned', event.target.checked)} />
              <strong>Enable portioning</strong> — let cashiers pick a portion size at the till
            </label>
            {form.is_portioned && form.portions.length < 10 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={addPortion}><Plus size={14} /> Add portion</button>
            )}
          </div>
          {form.is_portioned && (
            <div className="portion-rows">
              {form.portions.length === 0 && <p className="muted">No portion options yet. Add one, e.g. Half (0.5) and Full (1).</p>}
              {form.portions.map((portion, index) => {
                const hasOverride = portion.price !== '' && portion.price !== null && portion.price !== undefined;
                const computed = hasOverride
                  ? Number(portion.price)
                  : (Number(form.selling_price) || 0) * (Number(portion.multiplier) || 0);
                return (
                  <div className="form-grid portion-row" key={index}>
                    <label className="field">
                      <span>Portion name</span>
                      <input value={portion.name} placeholder="e.g. Half" onChange={(event) => updatePortion(index, 'name', event.target.value)} />
                    </label>
                    <label className="field">
                      <span>Multiplier</span>
                      <input type="number" min="0.01" step="0.1" value={portion.multiplier} onChange={(event) => updatePortion(index, 'multiplier', event.target.value)} />
                      <small className="muted">Calculated: {formatMoney(computed)}</small>
                    </label>
                    <label className="field">
                      <span>Price override (optional)</span>
                      <input type="number" min="0" step="0.01" value={portion.price} placeholder="Auto from multiplier" onChange={(event) => updatePortion(index, 'price', event.target.value)} />
                    </label>
                    <div className="portion-remove">
                      <button type="button" className="btn btn-icon danger-icon" onClick={() => removePortion(index)} aria-label={`Remove portion ${index + 1}`}><Trash2 size={16} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
