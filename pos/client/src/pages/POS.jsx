import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CreditCard,
  Minus,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  ScanLine,
  Search,
  ShoppingCart,
  Trash2,
  UserRound
} from 'lucide-react';
import { api, formatMoney, round2 } from '../api';
import { useSettings } from '../context/SettingsContext';
import { useBranch } from '../context/BranchContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import CustomerPicker from '../components/CustomerPicker';
import SaleReceipt from '../components/SaleReceipt';
import { StockBadge } from '../components/Badges';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';

const METHODS = ['CASH', 'MPESA', 'BANK', 'OTHER'];
const METHOD_LABELS = { CASH: 'Cash', MPESA: 'M-Pesa', BANK: 'Bank', OTHER: 'Other' };

export default function POS() {
  const toast = useToast();
  const { settings } = useSettings();
  const { branchId } = useBranch();
  const searchRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [orderDiscount, setOrderDiscount] = useState('0');

  const [tenderOpen, setTenderOpen] = useState(false);
  const [payments, setPayments] = useState([{ method: 'CASH', amount: '', reference: '' }]);
  const [amountTouched, setAmountTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receiptSaleId, setReceiptSaleId] = useState(null);
  const [shiftWarning, setShiftWarning] = useState(false);
  const [creditSale, setCreditSale] = useState(false);
  const [creditNote, setCreditNote] = useState('');

  useEffect(() => {
    let active = true;
    const branchParam = typeof branchId === 'number' ? branchId : undefined;
    const checkShift = () => api.get('/shifts/current', { branch_id: branchParam })
      .then(res => { if (active) setShiftWarning(Boolean(settings?.requireShift) && !res.data); })
      .catch(() => { if (active) setShiftWarning(false); });
    checkShift();
    const timer = setInterval(checkShift, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [branchId, settings?.requireShift]);

  const loadProducts = useCallback(() => {
    let active = true;
    setLoadingProducts(true);
    api.get('/products', { search, category_id: categoryId || undefined, active: true, limit: 200 })
      .then((res) => { if (active) setProducts(res.data || []); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoadingProducts(false); });
    return () => { active = false; };
  }, [search, categoryId, toast]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 200);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data || [])).catch(() => {});
  }, []);

  const sellable = useMemo(() => products.filter((product) => !product.track_stock || Number(product.stock_quantity) > 0), [products]);

  const totals = useMemo(() => {
    const gross = cart.reduce((sum, item) => sum + Number(item.product.selling_price) * item.quantity, 0);
    const lineDiscounts = cart.reduce((sum, item) => sum + (Number(item.discount) || 0), 0);
    const subtotal = round2(Math.max(0, gross - lineDiscounts));
    const discount = Math.max(0, Number(orderDiscount) || 0);
    const taxable = round2(Math.max(0, subtotal - discount));
    const taxRate = Number(settings?.taxRate) || 0;
    const tax = round2(taxable * taxRate);
    return {
      gross: round2(gross),
      lineDiscounts: round2(lineDiscounts),
      subtotal,
      discount,
      tax,
      taxLabel: settings?.taxLabel || 'Tax',
      total: round2(taxable + tax)
    };
  }, [cart, orderDiscount, settings]);

  const tendered = payments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
  const change = round2(tendered - totals.total);
  const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (tenderOpen && payments.length === 1 && !amountTouched) {
      setPayments((current) => [{ ...current[0], amount: totals.total.toFixed(2) }]);
    }
  }, [totals.total, tenderOpen, payments.length, amountTouched]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = document.activeElement?.tagName;
      const editing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
      if ((event.key === '/' && !editing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (event.key === 'Escape') {
        if (tenderOpen) setTenderOpen(false);
        else if (receiptSaleId) setReceiptSaleId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tenderOpen, receiptSaleId]);

  const addToCart = (product) => {
    if (!product) return;
    const max = product.track_stock ? Number(product.stock_quantity) : Infinity;
    if (max <= 0) {
      toast.error(`${product.name} is out of stock`);
      return;
    }
    const existing = cart.find((item) => item.product.id === product.id);
    if (existing) {
      if (existing.quantity >= max) {
        toast.error(`Only ${max} ${product.unit || 'units'} of ${product.name} available`);
        return;
      }
      setCart((current) => current.map((item) => (
        item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      )));
      return;
    }
    setCart((current) => [...current, { product, quantity: 1, discount: 0 }]);
  };

  const changeQuantity = (productId, delta) => {
    const item = cart.find((line) => line.product.id === productId);
    if (!item) return;
    const max = item.product.track_stock ? Number(item.product.stock_quantity) : Infinity;
    if (item.quantity + delta > max) {
      toast.error(`Only ${max} ${item.product.unit || 'units'} of ${item.product.name} available`);
      return;
    }
    const next = Math.max(1, item.quantity + delta);
    setCart((current) => current.map((line) => (
      line.product.id === productId ? { ...line, quantity: next } : line
    )));
  };

  const removeItem = (productId) => setCart((current) => current.filter((item) => item.product.id !== productId));

  const resetCart = () => {
    setCart([]);
    setCustomer(null);
    setOrderDiscount('0');
    setAmountTouched(false);
    setPayments([{ method: 'CASH', amount: '', reference: '' }]);
  };

  const openTender = () => {
    if (cart.length === 0) {
      toast.error('Add at least one item to the cart');
      return;
    }
    setPayments([{ method: 'CASH', amount: totals.total.toFixed(2), reference: '' }]);
    setAmountTouched(false);
    setCreditSale(false);
    setCreditNote('');
    setTenderOpen(true);
  };

  const updatePayment = (index, field, value) => {
    setPayments((current) => current.map((payment, position) => (
      position === index ? { ...payment, [field]: value } : payment
    )));
    if (field === 'amount') setAmountTouched(true);
  };

  const submitSale = async () => {
    const activePayments = payments.filter((payment) => Number(payment.amount) > 0);
    for (const payment of activePayments) {
      if (payment.method === 'MPESA' && !String(payment.reference || '').trim()) {
        toast.error('M-Pesa payments require a reference number');
        return;
      }
    }
    if (!creditSale && activePayments.length === 0) {
      toast.error('Enter a payment or choose sale on credit');
      return;
    }
    if (!creditSale && tendered + 0.005 < totals.total) {
      toast.error(`Payment is short by ${formatMoney(round2(totals.total - tendered))}`);
      return;
    }
    if (creditSale && tendered > totals.total + 0.005) {
      toast.error('Amount paid cannot exceed the sale total');
      return;
    }
    for (const item of cart) {
      if (item.product.track_stock && item.quantity > Number(item.product.stock_quantity)) {
        toast.error(`Insufficient stock for ${item.product.name}`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          unit_price: item.product.selling_price,
          discount: Number(item.discount) || 0
        })),
        payments: activePayments.map((payment) => ({
          method: payment.method,
          amount: Number(payment.amount),
          reference: payment.method === 'MPESA' ? String(payment.reference || '').trim() : ''
        })),
        is_credit: creditSale,
        credit_note: creditSale ? creditNote : '',
        customer_id: customer?.id || null,
        discount: totals.discount,
        notes: ''
      };
      // 'all' means the cashier's own branch — let the backend resolve it.
      if (typeof branchId === 'number') payload.branch_id = branchId;
      const res = await api.post('/sales', payload);
      toast.success(`Sale ${res.data?.invoice_no || ''} completed`);
      setTenderOpen(false);
      setReceiptSaleId(res.data?.id);
      resetCart();
      loadProducts();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page pos-page">
      <div className="page-header">
        <div>
          <h1>Point of Sale</h1>
          <p className="muted">Select products, build a cart and take payment.</p>
        </div>
        {shiftWarning && (
          <div className="pos-shift-warning">
            <AlertTriangle size={16} /> No shift is open. <Link to="/shifts">Start a shift</Link> before selling.
          </div>
        )}
        <div className="pos-search">
          <Search size={18} />
          <input
            ref={searchRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && products.length > 0) {
                event.preventDefault();
                addToCart(products[0]);
              }
            }}
            placeholder="Search products or scan barcode…  ( / or Ctrl+K )"
          />
          {search && <button className="input-icon-button" onClick={() => setSearch('')} aria-label="Clear search"><RotateCcw size={15} /></button>}
        </div>
      </div>

      <div className="pos-layout">
        <section className="pos-products">
          <div className="category-chips">
            <button type="button" className={`chip ${categoryId === '' ? 'chip-active' : ''}`} onClick={() => setCategoryId('')}>All</button>
            {categories.filter((category) => category.is_active !== 0).map((category) => (
              <button
                key={category.id}
                type="button"
                className={`chip ${String(categoryId) === String(category.id) ? 'chip-active' : ''}`}
                onClick={() => setCategoryId(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          {loadingProducts ? (
            <div className="panel-loading"><Spinner label="Loading products…" /></div>
          ) : sellable.length === 0 ? (
            <div className="card"><EmptyState icon={ScanLine} title="No products in stock" description="All products are out of stock or none match your filters." /></div>
          ) : (
            <div className="product-grid">
              {sellable.map((product) => {
                const quantity = Number(product.stock_quantity) || 0;
                const inCart = cart.find((item) => item.product.id === product.id)?.quantity || 0;
                const outOfStock = product.track_stock && quantity <= 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    className={`product-card ${outOfStock ? 'product-card-disabled' : ''}`}
                    onClick={() => addToCart(product)}
                    disabled={outOfStock}
                  >
                    <div className="product-card-top">
                      <span className="product-card-icon"><Package size={22} /></span>
                      <StockBadge quantity={quantity} reorderLevel={product.reorder_level} trackStock={product.track_stock} />
                    </div>
                    <strong>{product.name}</strong>
                    <small>{product.sku}{product.unit ? ` · ${product.unit}` : ''}</small>
                    <div className="product-card-bottom">
                      <span className="product-price">{formatMoney(product.selling_price)}</span>
                      <span className="product-stock">{quantity} {product.unit} · cost {formatMoney(product.cost_price)} · value {formatMoney(quantity * Number(product.cost_price))}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="cart-panel card">
          <div className="cart-header">
            <div>
              <h2><ShoppingCart size={19} /> Current sale</h2>
              <p className="muted">{totalQuantity} item{totalQuantity === 1 ? '' : 's'} in cart</p>
            </div>
            {cart.length > 0 && <button className="btn btn-ghost btn-sm" onClick={resetCart}><RotateCcw size={15} /> Clear</button>}
          </div>

          <div className="cart-items">
            {cart.length === 0 ? (
              <EmptyState icon={ShoppingCart} title="Cart is empty" description="Tap a product to add it to this sale." compact />
            ) : cart.map((item) => (
              <div className="cart-line" key={item.product.id}>
                <div className="cart-line-main">
                  <div>
                    <strong>{item.product.name}</strong>
                    <small>{formatMoney(item.product.selling_price)} each</small>
                  </div>
                  <button className="icon-button" onClick={() => removeItem(item.product.id)} aria-label={`Remove ${item.product.name}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="cart-line-controls">
                  <div className="qty-control">
                    <button onClick={() => changeQuantity(item.product.id, -1)} aria-label="Decrease quantity"><Minus size={14} /></button>
                    <span>{item.quantity}</span>
                    <button onClick={() => changeQuantity(item.product.id, 1)} aria-label="Increase quantity"><Plus size={14} /></button>
                  </div>
                  <label className="line-discount">
                    Disc
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={item.discount}
                      onChange={(event) => {
                        const max = Number(item.product.selling_price) * item.quantity;
                        const value = Math.min(max, Math.max(0, Number(event.target.value) || 0));
                        setCart((current) => current.map((line) => (
                          line.product.id === item.product.id ? { ...line, discount: round2(value) } : line
                        )));
                      }}
                    />
                  </label>
                  <strong className="cart-line-total">
                    {formatMoney(Number(item.product.selling_price) * item.quantity - (Number(item.discount) || 0))}
                  </strong>
                </div>
              </div>
            ))}
          </div>

          <div className="cart-customer">
            <label className="field">
              <span><UserRound size={14} /> Customer (optional)</span>
              <CustomerPicker value={customer} onSelect={setCustomer} />
            </label>
            <label className="field">
              <span>Order discount (KSh)</span>
              <input type="number" min="0" step="0.5" value={orderDiscount} onChange={(event) => setOrderDiscount(event.target.value)} />
            </label>
          </div>

          <div className="cart-totals">
            <div><span>Subtotal</span><strong>{formatMoney(totals.gross)}</strong></div>
            <div><span>Line discounts</span><strong>-{formatMoney(totals.lineDiscounts)}</strong></div>
            {totals.discount > 0 && <div><span>Order discount</span><strong>-{formatMoney(totals.discount)}</strong></div>}
            <div><span>{totals.taxLabel}</span><strong>{formatMoney(totals.tax)}</strong></div>
            <div className="cart-total-row"><span>Total</span><strong>{formatMoney(totals.total)}</strong></div>
          </div>

          <button className="btn btn-primary btn-block btn-large" onClick={openTender} disabled={cart.length === 0}>
            <CreditCard size={18} /> Take payment
          </button>
        </aside>
      </div>

      <Modal
        open={tenderOpen}
        onClose={() => setTenderOpen(false)}
        title="Take payment"
        subtitle={`Amount due: ${formatMoney(totals.total)}`}
        size="md"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setTenderOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={submitSale} disabled={submitting}>
              {submitting ? <Spinner size={16} label="Processing…" /> : <><Receipt size={16} /> Complete sale</>}
            </button>
          </>
        }
      >
        <div className="tender-summary">
          <div><Banknote size={18} /><span>Tendered</span><strong>{formatMoney(tendered)}</strong></div>
          <div className={change < 0 ? 'text-danger' : 'text-emerald'}>
            <span>Change</span>
            <strong>{formatMoney(change)}</strong>
          </div>
        </div>
        <div className="payment-rows">
          {payments.map((payment, index) => (
            <div className="payment-row" key={index}>
              <label className="field">
                <span>Method</span>
                <select value={payment.method} onChange={(event) => updatePayment(index, 'method', event.target.value)}>
                  {METHODS.map((method) => <option key={method} value={method}>{METHOD_LABELS[method]}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Amount (KSh)</span>
                <input type="number" min="0" step="0.01" value={payment.amount} onChange={(event) => updatePayment(index, 'amount', event.target.value)} />
              </label>
              {payment.method === 'MPESA' && (
                <label className="field">
                  <span>M-Pesa reference <em>*</em></span>
                  <input value={payment.reference} placeholder="e.g. QL7X8A2B1C" onChange={(event) => updatePayment(index, 'reference', event.target.value)} />
                </label>
              )}
              {payments.length > 1 && (
                <button className="btn btn-icon danger-icon" onClick={() => setPayments((current) => current.filter((_, position) => position !== index))} aria-label="Remove payment">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="tender-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => { setPayments((current) => [...current, { method: 'CASH', amount: '', reference: '' }]); setAmountTouched(true); }}>
            <Plus size={15} /> Add another payment
          </button>
          {payments.length === 1 && !amountTouched && <span className="muted">Amount filled automatically — edit to split payment.</span>}
        </div>
        <div className="credit-toggle">
          <label className="check-inline">
            <input type="checkbox" checked={creditSale} onChange={(e) => setCreditSale(e.target.checked)} />
            <strong>Sale on credit</strong> — record part or no payment now, collect later
          </label>
          {creditSale && (
            <>
              <div className="form-grid">
                <label className="field field-full"><span>Credit note / who owes</span><input value={creditNote} onChange={(e) => setCreditNote(e.target.value)} placeholder="Optional note" /></label>
              </div>
              <div className="credit-balance">Balance due now: <strong>{formatMoney(round2(Math.max(0, totals.total - tendered)))}</strong></div>
            </>
          )}
        </div>
        {!creditSale && tendered + 0.005 < totals.total && (
          <div className="form-error"><AlertTriangle size={16} /> Short by {formatMoney(round2(totals.total - tendered))}</div>
        )}
      </Modal>

      {receiptSaleId && (
        <SaleReceipt
          saleId={receiptSaleId}
          onClose={() => setReceiptSaleId(null)}
          autoPrint
          onNewSale={() => { setReceiptSaleId(null); resetCart(); }}
        />
      )}
    </div>
  );
}
