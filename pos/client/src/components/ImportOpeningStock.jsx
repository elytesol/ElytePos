import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { api, formatMoney } from '../api';
import { useToast } from './Toast';
import Modal from './Modal';
import ConfirmDialog from './ConfirmDialog';
import Spinner from './Spinner';
import { downloadText, parseCSV, rowsToProducts } from '../utils/csv';

export default function ImportOpeningStock({ open, onClose, onImported, branchId }) {
  const toast = useToast();
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState('set');
  const [replaceCatalogue, setReplaceCatalogue] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [downloading, setDownloading] = useState('');

  const rows = useMemo(() => rowsToProducts(parseCSV(csvText)), [csvText]);
  const validRows = useMemo(() => rows.filter(row => String(row.name || '').trim() || String(row.sku || '').trim()), [rows]);

  useEffect(() => {
    if (!open) {
      setCsvText('');
      setFileName('');
      setResult(null);
      setReplaceCatalogue(false);
    }
  }, [open]);

  async function fetchCsv(endpoint, filename, label) {
    setDownloading(label);
    try {
      const text = await api.text(endpoint);
      downloadText(filename, text);
      toast.success(`${label} downloaded`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDownloading('');
    }
  }

  async function onFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setCsvText(await file.text());
      setFileName(file.name);
      setResult(null);
    } catch {
      toast.error('Could not read that file');
    }
  }

  async function submit() {
    if (validRows.length === 0) {
      toast.error('Upload a CSV with at least one product name');
      return;
    }
    if (replaceCatalogue) {
      setConfirmReplace(true);
      return;
    }
    await runImport();
  }

  async function runImport() {
    setSaving(true);
    setConfirmReplace(false);
    try {
      const payload = {
        mode,
        replaceCatalogue,
        rows: validRows.map(row => ({
          name: row.name || undefined,
          sku: row.sku || undefined,
          category: row.category || undefined,
          quantity: row.quantity === '' || row.quantity === undefined ? undefined : row.quantity,
          cost_price: row.cost_price === '' || row.cost_price === undefined ? undefined : row.cost_price,
          selling_price: row.selling_price === '' || row.selling_price === undefined ? undefined : row.selling_price,
          reorder_level: row.reorder_level === '' || row.reorder_level === undefined ? undefined : row.reorder_level
        }))
      };
      // 'all' is omitted so the backend uses the importer's own branch.
      if (typeof branchId === 'number') payload.branch_id = branchId;
      const response = await api.post('/products/import', payload);
      setResult(response.data);
      toast.success(response.message || 'Import complete');
      onImported?.();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Import opening stock"
        subtitle="Create products and update stock, cost and selling prices from a CSV file"
        size="lg"
        footer={
          <>
            <button className="btn btn-ghost" onClick={onClose}>Close</button>
            <button className="btn btn-primary" onClick={submit} disabled={saving || validRows.length === 0}>
              <Upload size={16} /> {saving ? 'Importing…' : `Import ${validRows.length || ''} rows`}
            </button>
          </>
        }
      >
        <div className="import-help">
          <p>
            Only the <strong>name</strong> column is required. Add <strong>quantity</strong>,{' '}
            <strong>cost_price</strong> and <strong>selling_price</strong> to set opening stock and prices in bulk.
            New products are created automatically with no supplier. Existing products are matched by name or SKU.
          </p>
          <div className="import-downloads">
            <button className="btn btn-secondary btn-sm" onClick={() => fetchCsv('/products/template.csv', 'elytepos-opening-stock-template.csv', 'Template')} disabled={Boolean(downloading)}>
              <Download size={15} /> {downloading === 'Template' ? 'Downloading…' : 'Download template'}
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => fetchCsv('/products/export.csv', 'elytepos-products.csv', 'Export')} disabled={Boolean(downloading)}>
              <Download size={15} /> {downloading === 'Export' ? 'Downloading…' : 'Export current products'}
            </button>
          </div>
          <p className="muted small">Tip: export your products, edit prices in the spreadsheet, then re-upload the same file. If a product name contains a comma, wrap it in quotes: "Muratina (Fresh, 1 Litre)".</p>
        </div>

        <div className="form-grid import-controls">
          <label className="field field-full">
            <span>CSV file</span>
            <input type="file" accept=".csv,.txt,text/csv" onChange={onFile} />
            {fileName && <small className="block muted">Loaded: {fileName} · {validRows.length} rows</small>}
          </label>
          <label className="field">
            <span>Stock handling</span>
            <select value={mode} onChange={(event) => setMode(event.target.value)}>
              <option value="set">Set as opening stock</option>
              <option value="add">Add to current stock</option>
            </select>
          </label>
          <div className="field checkbox-field import-checkbox">
            <label className="check-inline">
              <input type="checkbox" checked={replaceCatalogue} onChange={(event) => setReplaceCatalogue(event.target.checked)} />
              Replace catalogue (deactivate all existing products first)
            </label>
          </div>
        </div>

        {replaceCatalogue && (
          <div className="import-warning"><AlertTriangle size={16} /> Existing products will be deactivated. Sales history is kept.</div>
        )}

        {!csvText ? (
          <div className="import-empty"><FileSpreadsheet size={28} /><p>Choose a CSV file to preview your products here.</p></div>
        ) : (
          <div className="import-preview">
            <div className="table-wrap">
              <table className="compact-table">
                <thead><tr><th>Name</th><th>SKU</th><th>Quantity</th><th>Cost</th><th>Selling price</th></tr></thead>
                <tbody>
                  {validRows.slice(0, 10).map((row, index) => (
                    <tr key={index}>
                      <td><strong>{row.name || <span className="muted">from SKU</span>}</strong></td>
                      <td className="mono">{row.sku || '—'}</td>
                      <td>{row.quantity || '—'}</td>
                      <td>{row.cost_price ? formatMoney(row.cost_price) : '—'}</td>
                      <td>{row.selling_price ? formatMoney(row.selling_price) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {validRows.length > 10 && <p className="muted small">Showing first 10 of {validRows.length} rows.</p>}
          </div>
        )}

        {result && (
          <div className="import-result">
            <div className="import-summary">
              <span><CheckCircle2 size={16} /> {result.created} created</span>
              <span>{result.updated} updated</span>
              <span>{result.deactivated} deactivated</span>
              <span className={result.errors.length ? 'error-text' : ''}>{result.errors.length} errors</span>
            </div>
            {result.errors.length > 0 && (
              <div className="table-wrap">
                <table className="compact-table">
                  <thead><tr><th>Row</th><th>Product</th><th>Problem</th></tr></thead>
                  <tbody>
                    {result.errors.slice(0, 20).map((error, index) => (
                      <tr key={index}><td>{error.row}</td><td>{error.name || '—'}</td><td className="error-text">{error.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {saving && <Spinner label="Importing…" />}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmReplace}
        title="Replace the whole catalogue?"
        message="All existing products will be deactivated and only the products in this CSV will be active. Past sales and stock movements are preserved."
        confirmLabel="Replace and import"
        danger
        onCancel={() => setConfirmReplace(false)}
        onConfirm={runImport}
      />
    </>
  );
}
