import { useEffect, useState } from 'react';
import { Boxes, KeyRound, Save, Send, Settings as SettingsIcon, Smartphone } from 'lucide-react';
import { api, formatMoney } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Toast';
import Spinner from '../components/Spinner';

const toForm = (settings) => ({
  businessName: settings.businessName || '',
  address: settings.address || '',
  phone: settings.phone || '',
  email: settings.email || '',
  currencySymbol: settings.currencySymbol || 'KSh',
  taxRate: String(settings.taxRate ?? 0),
  taxLabel: settings.taxLabel || 'VAT',
  receiptFooter: settings.receiptFooter || '',
  lowStockThreshold: String(settings.lowStockThreshold ?? 10),
  allowNegativeStock: Boolean(settings.allowNegativeStock),
  autoPrint: Boolean(settings.autoPrintReceipt),
  requireShift: Boolean(settings.requireShift),
  invoicePrefix: settings.invoicePrefix || 'POS'
});

const toMpesaForm = (data) => ({
  consumer_key: data?.consumer_key || '',
  consumer_secret: data?.consumer_secret || '',
  shortcode: data?.shortcode || '',
  passkey: data?.passkey || '',
  env: data?.env || 'demo',
  enabled: Boolean(data?.enabled),
  stk_enabled: Boolean(data?.stk_enabled),
  configured: Boolean(data?.configured)
});

const isMaskedValue = (value) => /[•*]/.test(String(value || ''));

export default function Settings() {
  const toast = useToast();
  const { has } = useAuth();
  const { settings, refresh: refreshSettings } = useSettings();
  const [form, setForm] = useState(() => toForm(settings));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [changingPassword, setChangingPassword] = useState(false);
  const [catalogueTypes, setCatalogueTypes] = useState([]);
  const [catalogue, setCatalogue] = useState('');
  const [loadingCatalogue, setLoadingCatalogue] = useState(false);
  const [mpesaForm, setMpesaForm] = useState(() => toMpesaForm(null));
  const [loadingMpesa, setLoadingMpesa] = useState(true);
  const [savingMpesa, setSavingMpesa] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testAmount, setTestAmount] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/settings')
      .then((res) => { if (active) setForm(toForm(res.data || settings)); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    api.get('/settings/catalogue-types')
      .then((res) => {
        setCatalogueTypes(res.data || []);
        setCatalogue((current) => current || res.data?.[0]?.slug || '');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/settings/mpesa')
      .then((res) => { if (active) setMpesaForm(toMpesaForm(res.data)); })
      .catch(() => {})
      .finally(() => { if (active) setLoadingMpesa(false); });
    return () => { active = false; };
  }, []);

  const setMpesaField = (field, value) => setMpesaForm((current) => ({ ...current, [field]: value }));

  const saveMpesa = async (event) => {
    event.preventDefault();
    const payload = {
      env: mpesaForm.env,
      enabled: mpesaForm.enabled,
      stk_enabled: mpesaForm.stk_enabled
    };
    for (const key of ['consumer_key', 'consumer_secret', 'shortcode', 'passkey']) {
      const value = String(mpesaForm[key] || '').trim();
      if (value && !isMaskedValue(value)) payload[key] = value;
    }
    setSavingMpesa(true);
    try {
      const res = await api.put('/settings/mpesa', payload);
      setMpesaForm(toMpesaForm(res.data));
      await refreshSettings();
      toast.success(res.message || 'M-Pesa settings saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingMpesa(false);
    }
  };

  const sendTestStk = async (event) => {
    event.preventDefault();
    if (!testPhone.trim()) { toast.error('Enter a phone number for the test STK push'); return; }
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await api.post('/settings/mpesa/test', {
        phone: testPhone,
        amount: testAmount === '' ? undefined : Number(testAmount)
      });
      setTestResult({ ok: true, text: `${res.message}${res.data?.checkoutRequestId ? ` · Checkout: ${res.data.checkoutRequestId}` : ''}` });
      toast.success(res.message || 'Test STK push sent');
    } catch (err) {
      setTestResult({ ok: false, text: err.message });
      toast.error(err.message);
    } finally {
      setSendingTest(false);
    }
  };

  const loadCatalogue = async () => {
    if (!catalogue) return;
    setLoadingCatalogue(true);
    try {
      const res = await api.post('/settings/catalogue', { businessType: catalogue });
      toast.success(res.message || 'Catalogue loaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingCatalogue(false);
    }
  };

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const save = async (event) => {
    event.preventDefault();
    if (!form.businessName.trim()) { toast.error('Business name is required'); return; }
    const taxRate = Number(form.taxRate);
    const lowStockThreshold = Number(form.lowStockThreshold);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate >= 1) {
      toast.error('Tax rate must be a fraction between 0 and 1 (e.g. 0.08 for 8%)');
      return;
    }
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      toast.error('Low stock threshold must be a positive number');
      return;
    }
    const payload = {
      businessName: form.businessName,
      address: form.address,
      phone: form.phone,
      email: form.email,
      currencySymbol: form.currencySymbol,
      taxRate,
      taxLabel: form.taxLabel,
      receiptFooter: form.receiptFooter,
      lowStockThreshold,
      allowNegativeStock: form.allowNegativeStock,
      invoicePrefix: form.invoicePrefix,
      // The UI calls it "autoPrint"; the backend stores it as autoPrintReceipt.
      autoPrintReceipt: form.autoPrint,
      requireShift: form.requireShift
    };
    setSaving(true);
    try {
      const res = await api.put('/settings', payload);
      setForm(toForm(res.data || payload));
      await refreshSettings();
      toast.success(res.message || 'Settings saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (!password.currentPassword || !password.newPassword) { toast.error('Enter your current and new password'); return; }
    if (password.newPassword.length < 6) { toast.error('New password must be at least 6 characters'); return; }
    if (password.newPassword !== password.confirmPassword) { toast.error('New passwords do not match'); return; }
    setChangingPassword(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword: password.currentPassword,
        newPassword: password.newPassword
      });
      toast.success(res.message || 'Password changed');
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) return <div className="page"><div className="card panel-loading"><Spinner label="Loading settings…" /></div></div>;

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Settings</h1><p className="muted">Business details, taxes, receipts and security.</p></div>
      </div>

      <form onSubmit={save}>
        <div className="card settings-card">
          <div className="card-header"><div><h2><SettingsIcon size={18} /> Business details</h2><p className="muted">Shown on receipts and in the top bar.</p></div></div>
          <div className="form-grid">
            <label className="field"><span>Business name</span><input value={form.businessName} onChange={(event) => setField('businessName', event.target.value)} /></label>
            <label className="field"><span>Currency symbol</span><input value={form.currencySymbol} onChange={(event) => setField('currencySymbol', event.target.value)} placeholder="KSh" /></label>
            <label className="field field-full"><span>Address</span><input value={form.address} onChange={(event) => setField('address', event.target.value)} /></label>
            <label className="field"><span>Phone</span><input value={form.phone} onChange={(event) => setField('phone', event.target.value)} /></label>
            <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} /></label>
          </div>
        </div>

        <div className="card settings-card">
          <div className="card-header"><div><h2>Tax & invoicing</h2><p className="muted">Applied to every new sale.</p></div></div>
          <div className="form-grid">
            <label className="field"><span>Tax rate (fraction)</span><input type="number" min="0" max="0.99" step="0.01" value={form.taxRate} onChange={(event) => setField('taxRate', event.target.value)} /><small className="muted">e.g. 0.08 = 8%</small></label>
            <label className="field"><span>Tax label</span><input value={form.taxLabel} onChange={(event) => setField('taxLabel', event.target.value)} placeholder="VAT" /></label>
            <label className="field"><span>Invoice prefix</span><input value={form.invoicePrefix} onChange={(event) => setField('invoicePrefix', event.target.value)} placeholder="POS" /></label>
            <label className="field"><span>Low stock threshold</span><input type="number" min="0" step="1" value={form.lowStockThreshold} onChange={(event) => setField('lowStockThreshold', event.target.value)} /></label>
          </div>
          <div className="settings-preview">Example price {formatMoney(1000, form.currencySymbol)} · {Number(form.taxRate || 0) * 100}% {form.taxLabel || 'tax'} = {formatMoney(1000 * Number(form.taxRate || 0), form.currencySymbol)}</div>
        </div>

        <div className="card settings-card">
          <div className="card-header"><div><h2>Receipts & stock behaviour</h2></div></div>
          <div className="form-grid">
            <label className="field field-full"><span>Receipt footer</span><textarea rows={2} value={form.receiptFooter} onChange={(event) => setField('receiptFooter', event.target.value)} /></label>
            <div className="field field-full">
              <label className="check-inline"><input type="checkbox" checked={form.autoPrint} onChange={(event) => setField('autoPrint', event.target.checked)} /> Auto-print receipt after a sale</label>
              <label className="check-inline"><input type="checkbox" checked={form.allowNegativeStock} onChange={(event) => setField('allowNegativeStock', event.target.checked)} /> Allow negative stock</label>
              <label className="check-inline"><input type="checkbox" checked={form.requireShift} onChange={(event) => setField('requireShift', event.target.checked)} /> Mandatory shifts (block sales &amp; expenses until a shift is started)</label>
            </div>
          </div>
        </div>

        <div className="card settings-card">
          <div className="card-header">
            <div><h2><Boxes size={18} /> Business type catalogue</h2><p className="muted">Preload ready-made products and categories for your kind of business. Current products are deactivated, not deleted.</p></div>
          </div>
          <div className="form-grid">
            <label className="field field-full">
              <span>Business type</span>
              <select value={catalogue} onChange={(event) => setCatalogue(event.target.value)}>
                {catalogueTypes.map((type) => <option key={type.slug} value={type.slug}>{type.label}</option>)}
              </select>
            </label>
            <div className="field-full">
              <button type="button" className="btn btn-secondary" onClick={loadCatalogue} disabled={loadingCatalogue || !catalogue}>
                {loadingCatalogue ? <Spinner size={16} label="Loading catalogue…" /> : <><Boxes size={16} /> Load catalogue</>}
              </button>
            </div>
          </div>
        </div>

        {has('settings.write') && (
          <div className="settings-save">
            <button type="submit" className="btn btn-primary btn-large" disabled={saving}>
              {saving ? <Spinner size={17} label="Saving…" /> : <><Save size={17} /> Save settings</>}
            </button>
          </div>
        )}
      </form>

      {loadingMpesa ? (
        <div className="card settings-card panel-loading"><Spinner label="Loading M-Pesa settings…" /></div>
      ) : (
        <div className="card settings-card">
          <div className="card-header">
            <div>
              <h2><Smartphone size={18} /> M-Pesa Daraja</h2>
              <p className="muted">Configure Safaricom Daraja for STK Push payments at the till. Saved secrets are masked.</p>
            </div>
          </div>
          <form onSubmit={saveMpesa} className="form-grid">
            <label className="field">
              <span>Consumer key</span>
              <input value={mpesaForm.consumer_key} onChange={(event) => setMpesaField('consumer_key', event.target.value)} placeholder="Daraja consumer key" disabled={!has('settings.write')} />
            </label>
            <label className="field">
              <span>Consumer secret</span>
              <input type="password" value={mpesaForm.consumer_secret} onChange={(event) => setMpesaField('consumer_secret', event.target.value)} placeholder="Daraja consumer secret" disabled={!has('settings.write')} autoComplete="new-password" />
            </label>
            <label className="field">
              <span>Shortcode / Till number</span>
              <input value={mpesaForm.shortcode} onChange={(event) => setMpesaField('shortcode', event.target.value)} placeholder="e.g. 174379" disabled={!has('settings.write')} />
            </label>
            <label className="field">
              <span>Passkey</span>
              <input type="password" value={mpesaForm.passkey} onChange={(event) => setMpesaField('passkey', event.target.value)} placeholder="Daraja Lipa Na M-Pesa passkey" disabled={!has('settings.write')} autoComplete="new-password" />
            </label>
            <label className="field">
              <span>Environment</span>
              <select value={mpesaForm.env} onChange={(event) => setMpesaField('env', event.target.value)} disabled={!has('settings.write')}>
                <option value="demo">Demo (simulated, no real API calls)</option>
                <option value="sandbox">Sandbox</option>
                <option value="production">Production</option>
              </select>
            </label>
            <div className="field checkbox-field">
              <label className="check-inline">
                <input type="checkbox" checked={mpesaForm.enabled} onChange={(event) => setMpesaField('enabled', event.target.checked)} disabled={!has('settings.write')} />
                Enable M-Pesa payments
              </label>
              <label className="check-inline">
                <input type="checkbox" checked={mpesaForm.stk_enabled} onChange={(event) => setMpesaField('stk_enabled', event.target.checked)} disabled={!has('settings.write')} />
                Enable STK push at till
              </label>
            </div>
            <div className="field-full">
              <div className="settings-preview">
                <strong>Daraja callback URL:</strong> in the Safaricom Daraja portal, set the STK Push Callback URL to
                {' '}<code>https://your-domain/api/mpesa/callback</code>. You can also supply it via the server's
                {' '}<code>MPESA_CALLBACK_URL</code> environment variable. This public endpoint confirms payments and records them against the sale automatically.
                Leave masked secret values unchanged to keep the stored credentials. Demo mode simulates STK pushes and auto-confirms them without calling Safaricom.
              </div>
            </div>
            {has('settings.write') && (
              <div className="field-full">
                <button type="submit" className="btn btn-secondary" disabled={savingMpesa}>
                  {savingMpesa ? <Spinner size={16} label="Saving…" /> : <><Save size={16} /> Save M-Pesa settings</>}
                </button>
              </div>
            )}
          </form>

          {has('settings.write') && (
            <form onSubmit={sendTestStk} className="mpesa-test-form">
              <h3>Send test STK push</h3>
              <p className="muted">Sends a 1 KSh (or custom amount) prompt without creating a sale.</p>
              <div className="form-grid">
                <label className="field"><span>Phone number *</span><input value={testPhone} onChange={(event) => setTestPhone(event.target.value)} placeholder="0712345678" /></label>
                <label className="field"><span>Amount (KSh, optional)</span><input type="number" min="1" step="1" value={testAmount} onChange={(event) => setTestAmount(event.target.value)} placeholder="1" /></label>
              </div>
              <div className="mpesa-test-actions">
                <button type="submit" className="btn btn-secondary btn-sm" disabled={sendingTest}>
                  {sendingTest ? <Spinner size={15} label="Sending…" /> : <><Send size={15} /> Send test STK push</>}
                </button>
              </div>
              {testResult && (
                <div className={testResult.ok ? 'settings-preview' : 'form-error'}>
                  {testResult.text}
                </div>
              )}
            </form>
          )}
        </div>
      )}

      <div className="card settings-card">
        <div className="card-header"><div><h2><KeyRound size={18} /> Change password</h2><p className="muted">Use at least 6 characters for your new password.</p></div></div>
        <form onSubmit={changePassword} className="form-grid">
          <label className="field"><span>Current password</span><input type="password" value={password.currentPassword} onChange={(event) => setPassword((current) => ({ ...current, currentPassword: event.target.value }))} autoComplete="current-password" /></label>
          <label className="field"><span>New password</span><input type="password" value={password.newPassword} onChange={(event) => setPassword((current) => ({ ...current, newPassword: event.target.value }))} autoComplete="new-password" /></label>
          <label className="field"><span>Confirm new password</span><input type="password" value={password.confirmPassword} onChange={(event) => setPassword((current) => ({ ...current, confirmPassword: event.target.value }))} autoComplete="new-password" /></label>
          <div className="field-full"><button className="btn btn-secondary" disabled={changingPassword}>{changingPassword ? 'Changing…' : 'Change password'}</button></div>
        </form>
      </div>
    </div>
  );
}
