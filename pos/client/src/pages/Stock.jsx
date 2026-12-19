import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  Download,
  Package,
  PieChart,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2
} from 'lucide-react';
import { api, formatDateTime, formatMoney } from '../api';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { useToast } from '../components/Toast';
import KpiCard from '../components/KpiCard';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { StockBadge } from '../components/Badges';
import PermissionGate from '../components/PermissionGate';

const TABS = [
  { key: 'receive', label: 'Receive', icon: Download },
  { key: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
  { key: 'movements', label: 'Movements', icon: ClipboardList },
  { key: 'low', label: 'Low stock', icon: AlertTriangle },
  { key: 'reorder', label: 'Reorder', icon: RefreshCw },
  { key: 'valuation', label: 'Valuation', icon: PieChart },
  { key: 'transfers', label: 'Transfers', icon: ArrowLeftRight }
];

const emptyReceive = { product_id: '', quantity: '', unit_cost: '', selling_price: '', supplier_id: '', reference: '', note: '' };
const emptyAdjust = { product_id: '', mode: 'signed', quantity: '', note: '', reference: '' };

/** Only numeric branch ids are sent to the API; 'all' is omitted so the backend resolves its default. */
function branchParam(branchId) {
  return typeof branchId === 'number' ? branchId : undefined;
}

function optionalNumber(value) {
  return value === '' || value === undefined || value === null ? undefined : Number(value);
}

function ProductSelect({ products, value, onChange, placeholder = 'Choose a product', showSku = true }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{placeholder}</option>
      {products.map((product) => (
        <option key={product.id} value={product.id}>{showSku ? `${product.name} (${product.sku})` : product.name}</option>
      ))}
    </select>
  );
}

function ReceiveTab({ products, suppliers, branchId }) {
  const toast = useToast();
  const [single, setSingle] = useState(emptyReceive);
  const [bulk, setBulk] = useState([{ key: 1, product_id: '', quantity: '', unit_cost: '', selling_price: '', note: '' }]);
  const [bulkMeta, setBulkMeta] = useState({ reference: '', supplier_id: '' });
  const [saving, setSaving] = useState(false);

  const setSingleField = (field, value) => setSingle((current) => ({ ...current, [field]: value }));
  const setRow = (key, field, value) => setBulk((current) => current.map((row) => (row.key === key ? { ...row, [field]: value } : row)));

  const submitSingle = async (event) => {
    event.preventDefault();
    if (!single.product_id || !(Number(single.quantity) > 0)) {
      toast.error('Choose a product and a positive quantity');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        product_id: Number(single.product_id),
        quantity: Number(single.quantity),
        unit_cost: optionalNumber(single.unit_cost),
        supplier_id: single.supplier_id ? Number(single.supplier_id) : undefined,
        reference: single.reference,
        note: single.note,
        branch_id: branchParam(branchId)
      };
      if (single.selling_price !== '') payload.selling_price = Number(single.selling_price);
      const res = await api.post('/stock/receive', payload);
      toast.success(res.message || 'Stock received');
      setSingle(emptyReceive);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitBulk = async () => {
    const items = bulk
      .filter((row) => row.product_id && Number(row.quantity) > 0)
      .map((row) => ({
        product_id: Number(row.product_id),
        quantity: Number(row.quantity),
        unit_cost: optionalNumber(row.unit_cost),
        note: row.note,
        ...(row.selling_price !== '' ? { selling_price: Number(row.selling_price) } : {})
      }));
    if (items.length === 0) { toast.error('Add at least one product line'); return; }
    setSaving(true);
    try {
      const res = await api.post('/stock/bulk-receive', {
        items,
        reference: bulkMeta.reference || undefined,
        supplier_id: bulkMeta.supplier_id ? Number(bulkMeta.supplier_id) : undefined,
        branch_id: branchParam(branchId)
      });
      toast.success(res.message || 'Bulk receipt saved');
      setBulk([{ key: Date.now(), product_id: '', quantity: '', unit_cost: '', selling_price: '', note: '' }]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="two-column-grid">
      <div className="card">
        <div className="card-header"><div><h2>Single receipt</h2><p className="muted">Add stock to one product</p></div></div>
        <form onSubmit={submitSingle} className="form-grid">
          <label className="field field-full"><span>Product *</span><ProductSelect products={products} value={single.product_id} onChange={(value) => setSingleField('product_id', value)} /></label>
          <label className="field"><span>Quantity *</span><input type="number" min="0" step="1" value={single.quantity} onChange={(event) => setSingleField('quantity', event.target.value)} /></label>
          <label className="field"><span>Unit cost (KSh)</span><input type="number" min="0" step="0.01" value={single.unit_cost} onChange={(event) => setSingleField('unit_cost', event.target.value)} placeholder="Uses product cost if blank" /></label>
          <label className="field"><span>New selling price (KSh)</span><input type="number" min="0" step="0.01" value={single.selling_price} onChange={(event) => setSingleField('selling_price', event.target.value)} placeholder="Keeps current price if blank" /></label>
          <label className="field"><span>Supplier</span><select value={single.supplier_id} onChange={(event) => setSingleField('supplier_id', event.target.value)}><option value="">— None —</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
          <label className="field"><span>Reference</span><input value={single.reference} onChange={(event) => setSingleField('reference', event.target.value)} placeholder="e.g. GRN-1042" /></label>
          <label className="field field-full"><span>Note</span><input value={single.note} onChange={(event) => setSingleField('note', event.target.value)} /></label>
          <div className="field-full"><button className="btn btn-primary" disabled={saving}><Download size={16} /> Receive stock</button></div>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div><h2>Bulk receipt</h2><p className="muted">Receive a delivery with several products</p></div>
          <button className="btn btn-secondary btn-sm" onClick={() => setBulk((current) => [...current, { key: Date.now(), product_id: '', quantity: '', unit_cost: '', selling_price: '', note: '' }])}>
            <Plus size={15} /> Add row
          </button>
        </div>
        <div className="filters-bar">
          <input value={bulkMeta.reference} onChange={(event) => setBulkMeta((current) => ({ ...current, reference: event.target.value }))} placeholder="Reference (auto if blank)" />
          <select value={bulkMeta.supplier_id} onChange={(event) => setBulkMeta((current) => ({ ...current, supplier_id: event.target.value }))}>
            <option value="">No supplier</option>
            {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
          </select>
        </div>
        <div className="table-wrap">
          <table className="compact-table">
            <thead><tr><th>Product</th><th>Qty</th><th>Unit cost</th><th>New selling price</th><th>Note</th><th /></tr></thead>
            <tbody>
              {bulk.map((row) => (
                <tr key={row.key}>
                  <td><ProductSelect products={products} value={row.product_id} onChange={(value) => setRow(row.key, 'product_id', value)} /></td>
                  <td><input type="number" min="0" value={row.quantity} onChange={(event) => setRow(row.key, 'quantity', event.target.value)} /></td>
                  <td><input type="number" min="0" step="0.01" value={row.unit_cost} onChange={(event) => setRow(row.key, 'unit_cost', event.target.value)} /></td>
                  <td><input type="number" min="0" step="0.01" value={row.selling_price} onChange={(event) => setRow(row.key, 'selling_price', event.target.value)} placeholder="Blank = keep" /></td>
                  <td><input value={row.note} onChange={(event) => setRow(row.key, 'note', event.target.value)} /></td>
                  <td><button className="btn btn-icon danger-icon" onClick={() => setBulk((current) => current.filter((item) => item.key !== row.key))} aria-label="Remove row"><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-footer"><button className="btn btn-primary" onClick={submitBulk} disabled={saving}><Download size={16} /> Receive all lines</button></div>
      </div>
    </div>
  );
}

function AdjustTab({ products, branchId }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyAdjust);
  const [saving, setSaving] = useState(false);
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.product_id || form.quantity === '') { toast.error('Choose a product and enter an adjustment'); return; }
    const payload = {
      product_id: Number(form.product_id),
      note: form.note,
      reference: form.reference,
      branch_id: branchParam(branchId)
    };
    if (form.mode === 'signed') payload.quantity = Number(form.quantity);
    else payload.new_quantity = Number(form.quantity);
    if (!Number.isFinite(payload.quantity ?? payload.new_quantity) || (form.mode === 'signed' && Number(form.quantity) === 0)) {
      toast.error('Adjustment cannot be zero');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/stock/adjust', payload);
      toast.success(`${res.message} · new stock: ${res.data?.stock_quantity}`);
      setForm(emptyAdjust);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const selected = products.find((product) => String(product.id) === String(form.product_id));

  return (
    <div className="card adjust-card">
      <div className="card-header"><div><h2>Adjust stock</h2><p className="muted">Correct a count, record damage or a return.</p></div></div>
      <form onSubmit={submit} className="form-grid">
        <label className="field field-full"><span>Product *</span><ProductSelect products={products} value={form.product_id} onChange={(value) => setField('product_id', value)} /></label>
        <div className="field">
          <span>Adjustment mode</span>
          <div className="segmented">
            <button type="button" className={form.mode === 'signed' ? 'active' : ''} onClick={() => setField('mode', 'signed')}>Signed quantity</button>
            <button type="button" className={form.mode === 'new' ? 'active' : ''} onClick={() => setField('mode', 'new')}>New quantity</button>
          </div>
        </div>
        <label className="field">
          <span>{form.mode === 'signed' ? 'Quantity (+ / -) *' : 'New stock level *'}</span>
          <input type="number" step="1" value={form.quantity} onChange={(event) => setField('quantity', event.target.value)} placeholder={form.mode === 'signed' ? 'e.g. -3 or 12' : 'e.g. 40'} />
        </label>
        <label className="field"><span>Reference</span><input value={form.reference} onChange={(event) => setField('reference', event.target.value)} /></label>
        <label className="field"><span>Note</span><input value={form.note} onChange={(event) => setField('note', event.target.value)} placeholder="Reason for adjustment" /></label>
        {selected && (
          <div className="field field-full stock-preview">
            <strong>{selected.name}</strong>
            <span>Current stock: <StockBadge quantity={selected.stock_quantity} reorderLevel={selected.reorder_level} trackStock={selected.track_stock} /></span>
          </div>
        )}
        <div className="field-full"><button className="btn btn-primary" disabled={saving}><SlidersHorizontal size={16} /> Apply adjustment</button></div>
      </form>
    </div>
  );
}

function MovementsTab({ products, branchId }) {
  const [filters, setFilters] = useState({ product_id: '', type: '', from: '', to: '', search: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/stock/movements', { ...filters, branch_id: branchParam(branchId), page, limit: 15 })
      .then((res) => {
        if (!active) return;
        setData(res.data || []);
        setPagination(res.pagination || { page, pages: 1, total: 0 });
      })
      .catch(() => { if (active) setData([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, page, branchId]);

  const setFilter = (field, value) => { setFilters((current) => ({ ...current, [field]: value })); setPage(1); };

  return (
    <div className="card">
      <div className="filters-bar">
        <select value={filters.product_id} onChange={(event) => setFilter('product_id', event.target.value)}>
          <option value="">All products</option>
          {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select>
        <select value={filters.type} onChange={(event) => setFilter('type', event.target.value)}>
          <option value="">All types</option>
          {['RECEIPT', 'SALE', 'ADJUSTMENT', 'VOID', 'RETURN', 'DAMAGE', 'TRANSFER_OUT', 'TRANSFER_IN'].map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
        <input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} aria-label="From" />
        <input type="date" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} aria-label="To" />
        <div className="input-with-icon search-input"><Search size={16} /><input value={filters.search} onChange={(event) => setFilter('search', event.target.value)} placeholder="Product or reference…" /></div>
      </div>
      {loading ? (
        <div className="panel-loading"><Spinner label="Loading movements…" /></div>
      ) : data.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No movements found" description="Stock receipts, sales and adjustments appear here." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Product</th><th>Branch</th><th>Type</th><th>Qty</th><th>Balance</th><th>Unit cost</th><th>Reference</th><th>User</th></tr></thead>
              <tbody>
                {data.map((movement) => (
                  <tr key={movement.id}>
                    <td>{formatDateTime(movement.created_at)}</td>
                    <td><strong>{movement.product_name}</strong><small className="block muted mono">{movement.sku}</small></td>
                    <td>
                      {movement.branch_name ? <span className="branch-cell">{movement.branch_name}</span> : '—'}
                      {movement.to_branch_name && <small className="block muted">→ {movement.to_branch_name}</small>}
                    </td>
                    <td><span className={`badge ${['RECEIPT', 'RETURN', 'TRANSFER_IN'].includes(movement.type) ? 'badge-success' : movement.type === 'ADJUSTMENT' ? 'badge-warning' : 'badge-muted'}`}>{movement.type}</span></td>
                    <td className={Number(movement.quantity) < 0 ? 'text-danger' : 'text-emerald'}>{Number(movement.quantity) > 0 ? '+' : ''}{movement.quantity}</td>
                    <td>{movement.balance_after}</td>
                    <td>{formatMoney(movement.unit_cost)}</td>
                    <td className="mono">{movement.reference || '—'}</td>
                    <td>{movement.username || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pagination} limit={15} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function LowStockTab({ branchId }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.get('/stock/low-stock', { branch_id: branchParam(branchId) })
      .then((res) => { if (active) setData(res.data || []); })
      .catch(() => { if (active) setData([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [branchId]);
  return (
    <div className="card">
      <div className="card-header"><div><h2>Low stock</h2><p className="muted">Products at or below their reorder level.</p></div></div>
      {loading ? <div className="panel-loading"><Spinner label="Loading…" /></div> : data.length === 0 ? (
        <EmptyState icon={Boxes} title="Everything is well stocked" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Branch</th><th>Category</th><th>Supplier</th><th>In stock</th><th>Reorder at</th><th>Severity</th></tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong><small className="block muted mono">{row.sku}</small></td>
                  <td>{row.branch_name || '—'}</td>
                  <td>{row.category_name || '—'}</td>
                  <td>{row.supplier_name || '—'}</td>
                  <td><StockBadge quantity={row.stock_quantity} reorderLevel={row.reorder_level} /></td>
                  <td>{row.reorder_level}</td>
                  <td><span className="badge badge-warning">{Number(row.severity) >= 100 ? 'Critical' : `${row.severity}% below`}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ReorderTab({ branchId }) {
  const toast = useToast();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiving, setReceiving] = useState(null);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    api.get('/stock/reorder-suggestions', { branch_id: branchParam(branchId) })
      .then((res) => { if (active) setData(res.data || []); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [branchId, toast]);

  useEffect(() => { load(); }, [load]);

  const receive = async (row) => {
    setReceiving(row.id);
    try {
      const res = await api.post('/stock/receive', {
        product_id: row.id,
        quantity: row.suggestedQuantity,
        unit_cost: row.cost_price,
        supplier_id: row.supplier_id || undefined,
        note: 'Reorder suggestion',
        branch_id: branchParam(branchId)
      });
      toast.success(res.message || 'Reorder received');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReceiving(null);
    }
  };

  const totalCost = data.reduce((sum, row) => sum + (Number(row.estimatedCost) || 0), 0);

  return (
    <div className="card">
      <div className="card-header">
        <div><h2>Reorder suggestions</h2><p className="muted">Suggested quantities based on your reorder settings.</p></div>
        <span className="badge badge-warning">Est. total {formatMoney(totalCost)}</span>
      </div>
      {loading ? <div className="panel-loading"><Spinner label="Loading…" /></div> : data.length === 0 ? (
        <EmptyState icon={RefreshCw} title="Nothing to reorder" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Branch</th><th>Supplier</th><th>In stock</th><th>Reorder at</th><th>Suggested</th><th>Est. cost</th><th className="text-right">Action</th></tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong><small className="block muted mono">{row.sku}</small></td>
                  <td>{row.branch_name || '—'}</td>
                  <td>{row.supplier_name || '—'}</td>
                  <td>{row.stock_quantity}</td>
                  <td>{row.reorder_level}</td>
                  <td><strong>{row.suggestedQuantity} {row.unit}</strong></td>
                  <td>{formatMoney(row.estimatedCost)}</td>
                  <td className="text-right">
                    <PermissionGate permission="stock.write" fallback={<span className="muted">No access</span>}>
                      <button className="btn btn-secondary btn-sm" disabled={receiving === row.id} onClick={() => receive(row)}>
                        {receiving === row.id ? 'Receiving…' : <><Download size={15} /> Receive</>}
                      </button>
                    </PermissionGate>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ValuationTab({ branchId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.get('/stock/valuation', { branch_id: branchParam(branchId) })
      .then((res) => { if (active) setData(res.data || null); })
      .catch(() => { if (active) setData(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [branchId]);
  if (loading) return <div className="card panel-loading"><Spinner label="Calculating valuation…" /></div>;
  if (!data) return <div className="card"><EmptyState title="Valuation unavailable" /></div>;
  return (
    <div className="kpi-grid valuation-grid">
      <KpiCard label="Tracked products" value={data.products} icon={Package} />
      <KpiCard label="Units in stock" value={data.units} icon={Boxes} />
      <KpiCard label="Cost value" value={formatMoney(data.costValue)} icon={PieChart} />
      <KpiCard label="Retail value" value={formatMoney(data.retailValue)} icon={Download} tone="emerald" />
      <KpiCard label="Potential profit" value={formatMoney(data.potentialProfit)} icon={RefreshCw} tone="emerald" />
    </div>
  );
}

function TransfersTab({ products, branchId, canViewAll }) {
  const toast = useToast();
  const { user, has } = useAuth();
  const { branches: contextBranches } = useBranch();
  const [fetchedBranches, setFetchedBranches] = useState([]);
  const branches = contextBranches.length ? contextBranches : fetchedBranches;

  const ownBranchId = user?.branchId ?? null;
  const defaultFrom = typeof branchId === 'number'
    ? String(branchId)
    : String(ownBranchId || branches.find((branch) => branch.is_main)?.id || branches[0]?.id || '');

  const [form, setForm] = useState({ product_id: '', from_branch_id: defaultFrom, to_branch_id: '', quantity: '', note: '' });
  const [mode, setMode] = useState('single');
  const [bulkRows, setBulkRows] = useState([{ key: Date.now(), product_id: '', quantity: '', note: '' }]);
  const [bulkMeta, setBulkMeta] = useState({ from_branch_id: defaultFrom, to_branch_id: '', note: '' });
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ reference: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (contextBranches.length) return undefined;
    let active = true;
    api.get('/branches')
      .then((res) => { if (active) setFetchedBranches(Array.isArray(res?.data) ? res.data : []); })
      .catch(() => { if (active) setFetchedBranches([]); });
    return () => { active = false; };
  }, [contextBranches.length]);

  useEffect(() => {
    setForm((current) => ({ ...current, from_branch_id: defaultFrom }));
    setBulkMeta((current) => ({ ...current, from_branch_id: defaultFrom }));
  }, [defaultFrom]);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    api.get('/stock/transfers', { ...filters, branch_id: branchParam(branchId), page, limit: 15 })
      .then((res) => {
        if (!active) return;
        setData(res.data || []);
        setPagination(res.pagination || { page, pages: 1, total: 0 });
      })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, page, branchId, toast]);

  useEffect(() => { load(); }, [load]);

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const setFilter = (field, value) => { setFilters((current) => ({ ...current, [field]: value })); setPage(1); };
  const setBulkField = (field, value) => setBulkMeta((current) => ({ ...current, [field]: value }));
  const setBulkRow = (key, field, value) => setBulkRows((current) => current.map(row => (row.key === key ? { ...row, [field]: value } : row)));

  const fromOptions = canViewAll
    ? branches
    : (branches.length
      ? branches.filter((branch) => Number(branch.id) === Number(ownBranchId))
      : (ownBranchId ? [{ id: ownBranchId, name: user?.branchName || 'Your branch' }] : []));
  const toOptions = branches.filter((branch) => branch.is_active !== 0 && Number(branch.id) !== Number(form.from_branch_id));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.product_id || !form.from_branch_id || !form.to_branch_id || !(Number(form.quantity) > 0)) {
      toast.error('Choose a product, both branches and a positive quantity');
      return;
    }
    if (Number(form.from_branch_id) === Number(form.to_branch_id)) {
      toast.error('Choose two different branches');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/stock/transfer', {
        product_id: Number(form.product_id),
        from_branch_id: Number(form.from_branch_id),
        to_branch_id: Number(form.to_branch_id),
        quantity: Number(form.quantity),
        note: form.note
      });
      toast.success(res.message || 'Stock transferred');
      setForm((current) => ({ ...current, quantity: '', note: '' }));
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitBulk = async (event) => {
    event.preventDefault();
    if (!bulkMeta.from_branch_id || !bulkMeta.to_branch_id || Number(bulkMeta.from_branch_id) === Number(bulkMeta.to_branch_id)) {
      toast.error('Choose two different branches');
      return;
    }
    const items = bulkRows
      .filter(row => row.product_id && Number(row.quantity) > 0)
      .map(row => ({ product_id: Number(row.product_id), quantity: Number(row.quantity), note: row.note }));
    if (items.length === 0) { toast.error('Add at least one product with a quantity'); return; }
    setSaving(true);
    try {
      const res = await api.post('/stock/bulk-transfer', {
        from_branch_id: Number(bulkMeta.from_branch_id),
        to_branch_id: Number(bulkMeta.to_branch_id),
        note: bulkMeta.note,
        items
      });
      const skipped = res.data?.errors?.length || 0;
      toast.success(`${res.message}${skipped ? ` · ${skipped} line(s) skipped` : ''}`);
      setBulkRows([{ key: Date.now(), product_id: '', quantity: '', note: '' }]);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="transfers-layout">
      <div className="card transfer-form-card">
        <div className="card-header">
          <div><h2>New transfer</h2><p className="muted">Move stock between branches.</p></div>
          <div className="segmented-control">
            <button type="button" className={mode === 'single' ? 'active' : ''} onClick={() => setMode('single')}>Single product</button>
            <button type="button" className={mode === 'bulk' ? 'active' : ''} onClick={() => setMode('bulk')}>Bulk transfer</button>
          </div>
        </div>
        <PermissionGate permission="transfers.write" fallback={<EmptyState icon={ArrowLeftRight} title="Transfers require permission" description="Ask an administrator for transfers.write access." compact />}>
          {mode === 'single' ? (
            <form onSubmit={submit} className="form-grid transfer-form">
              <label className="field field-full"><span>Product *</span><ProductSelect products={products} value={form.product_id} onChange={(value) => setField('product_id', value)} showSku={false} /></label>
              <label className="field">
                <span>From branch *</span>
                <select value={form.from_branch_id} onChange={(event) => setField('from_branch_id', event.target.value)}>
                  <option value="">— Choose —</option>
                  {fromOptions.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>To branch *</span>
                <select value={form.to_branch_id} onChange={(event) => setField('to_branch_id', event.target.value)}>
                  <option value="">— Choose —</option>
                  {toOptions.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </label>
              <label className="field"><span>Quantity *</span><input type="number" min="1" step="1" value={form.quantity} onChange={(event) => setField('quantity', event.target.value)} /></label>
              <label className="field"><span>Note</span><input value={form.note} onChange={(event) => setField('note', event.target.value)} placeholder="Optional reason" /></label>
              <div className="field-full"><button className="btn btn-primary" disabled={saving}><ArrowLeftRight size={16} /> {saving ? 'Transferring…' : 'Transfer stock'}</button></div>
            </form>
          ) : (
            <form onSubmit={submitBulk} className="bulk-transfer-form">
              <div className="form-grid">
                <label className="field">
                  <span>From branch *</span>
                  <select value={bulkMeta.from_branch_id} onChange={(event) => setBulkField('from_branch_id', event.target.value)}>
                    <option value="">— Choose —</option>
                    {fromOptions.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>To branch *</span>
                  <select value={bulkMeta.to_branch_id} onChange={(event) => setBulkField('to_branch_id', event.target.value)}>
                    <option value="">— Choose —</option>
                    {branches.filter((branch) => branch.is_active !== 0 && Number(branch.id) !== Number(bulkMeta.from_branch_id))
                      .map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </select>
                </label>
                <label className="field field-full"><span>Note (applies to all lines)</span><input value={bulkMeta.note} onChange={(event) => setBulkField('note', event.target.value)} placeholder="e.g. Weekly stock movement" /></label>
              </div>
              <div className="table-wrap bulk-transfer-table">
                <table className="compact-table">
                  <thead><tr><th>Product</th><th>Quantity</th><th>Line note</th><th /></tr></thead>
                  <tbody>
                    {bulkRows.map((row) => (
                      <tr key={row.key}>
                        <td><ProductSelect products={products} value={row.product_id} onChange={(value) => setBulkRow(row.key, 'product_id', value)} showSku={false} /></td>
                        <td><input type="number" min="1" step="1" value={row.quantity} onChange={(event) => setBulkRow(row.key, 'quantity', event.target.value)} /></td>
                        <td><input value={row.note} onChange={(event) => setBulkRow(row.key, 'note', event.target.value)} placeholder="Optional" /></td>
                        <td><button type="button" className="btn btn-icon danger-icon" aria-label="Remove line" onClick={() => setBulkRows((current) => current.filter(item => item.key !== row.key))}><Trash2 size={15} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="bulk-transfer-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBulkRows((current) => [...current, { key: Date.now(), product_id: '', quantity: '', note: '' }])}><Plus size={15} /> Add product</button>
                <button className="btn btn-primary" disabled={saving}><ArrowLeftRight size={16} /> {saving ? 'Transferring…' : `Transfer ${bulkRows.filter(row => row.product_id && Number(row.quantity) > 0).length} products`}</button>
              </div>
            </form>
          )}
        </PermissionGate>
      </div>

      {has('transfers.read') && (
        <div className="card">
          <div className="card-header">
            <div><h2>Transfer history</h2><p className="muted">Movements between branches.</p></div>
          </div>
          <div className="filters-bar">
            <input value={filters.reference} onChange={(event) => setFilter('reference', event.target.value)} placeholder="Reference…" />
            <input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} aria-label="From date" />
            <input type="date" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} aria-label="To date" />
          </div>
          {loading ? (
            <div className="panel-loading"><Spinner label="Loading transfers…" /></div>
          ) : data.length === 0 ? (
            <EmptyState icon={ArrowLeftRight} title="No transfers yet" description="Stock moves between branches will appear here." compact />
          ) : (
            <>
              <div className="table-wrap transfer-history-wrap">
                <table className="transfer-history-table">
                  <thead><tr><th>Date</th><th>Product</th><th>Qty</th><th>From</th><th>To</th><th>Reference</th><th>User</th></tr></thead>
                  <tbody>
                    {data.map((movement) => (
                      <tr key={movement.id}>
                        <td>{dayjs(movement.created_at).format('DD MMM, HH:mm')}</td>
                        <td><strong>{movement.product_name}</strong><small className="block muted mono">{movement.sku}</small></td>
                        <td className={movement.type === 'TRANSFER_OUT' ? 'text-danger' : 'text-emerald'}>{Math.abs(Number(movement.quantity))}</td>
                        <td>{movement.from_branch_name || '—'}</td>
                        <td>{movement.to_branch_name || '—'}</td>
                        <td className="mono">{movement.reference || '—'}</td>
                        <td>{movement.username || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination {...pagination} limit={15} onChange={setPage} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Stock() {
  const { has } = useAuth();
  const { branchId, canViewAll } = useBranch();
  const [tab, setTab] = useState('receive');
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  useEffect(() => {
    api.get('/products', { active: true, limit: 200 }).then((res) => setProducts(res.data || [])).catch(() => {});
    api.get('/suppliers').then((res) => setSuppliers(res.data || [])).catch(() => {});
  }, []);

  const visibleTabs = TABS.filter((item) => item.key !== 'transfers' || has('transfers.read'));
  const activeTab = visibleTabs.some((item) => item.key === tab) ? tab : 'receive';

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Stock</h1><p className="muted">Receive, adjust and monitor your inventory.</p></div>
      </div>
      <div className="tabs">
        {visibleTabs.map((item) => {
          const Icon = item.icon;
          return <button key={item.key} className={`tab ${activeTab === item.key ? 'tab-active' : ''}`} onClick={() => setTab(item.key)}><Icon size={16} /> {item.label}</button>;
        })}
      </div>

      {activeTab === 'receive' && (
        <PermissionGate permission="stock.write" fallback={<div className="card"><EmptyState icon={Download} title="Stock receipts require permission" description="Ask an administrator for stock.write access." /></div>}>
          <ReceiveTab products={products} suppliers={suppliers} branchId={branchId} />
        </PermissionGate>
      )}
      {activeTab === 'adjust' && (
        <PermissionGate permission="stock.adjust" fallback={<div className="card"><EmptyState icon={SlidersHorizontal} title="Adjustments require permission" description="Ask an administrator for stock.adjust access." /></div>}>
          <AdjustTab products={products} branchId={branchId} />
        </PermissionGate>
      )}
      {activeTab === 'movements' && <MovementsTab products={products} branchId={branchId} />}
      {activeTab === 'low' && <LowStockTab branchId={branchId} />}
      {activeTab === 'reorder' && <ReorderTab branchId={branchId} />}
      {activeTab === 'valuation' && <ValuationTab branchId={branchId} />}
      {activeTab === 'transfers' && <TransfersTab products={products} branchId={branchId} canViewAll={canViewAll} />}
    </div>
  );
}
