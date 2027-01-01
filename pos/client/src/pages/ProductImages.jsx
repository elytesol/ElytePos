import { useState } from 'react';
import { CheckCircle2, Download, ImagePlus, FileSpreadsheet, ShieldCheck, Upload, X, AlertCircle } from 'lucide-react';
import { api, getToken } from '../api';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';

const STATUS_LABELS = {
  matched: 'Ready to apply',
  applied: 'Applied',
  skipped_existing: 'Already has photo',
  unmatched: 'No match',
  invalid: 'Invalid file'
};

export default function ProductImages() {
  const [photos, setPhotos] = useState([]);
  const [mapping, setMapping] = useState(null);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  const addPhotos = (files) => {
    const list = Array.from(files || []).filter((file) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(file.name));
    setPhotos((current) => [...current, ...list].slice(0, 100));
    setReport(null);
    setError('');
  };

  const downloadTemplate = async () => {
    try {
      const response = await fetch('/api/products/images/template', {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      if (!response.ok) throw new Error('Could not download the template');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'elytepos-product-images-template.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = async (dryRun) => {
    if (!photos.length) {
      setError('Choose at least one product photo first.');
      return;
    }
    setError('');
    setBusy(dryRun ? 'preview' : 'apply');
    try {
      const body = new FormData();
      photos.forEach((file) => body.append('photos', file));
      if (mapping) body.append('mapping', mapping);
      body.append('dry_run', dryRun ? 'true' : 'false');
      body.append('overwrite', overwrite ? 'true' : 'false');
      const result = await api.upload('/products/images/bulk', body);
      setReport(result);
      if (!dryRun) {
        setPhotos([]);
        setMapping(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const summary = report?.summary;
  const results = report?.results || [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Bulk product photos</h1>
          <p className="muted">Attach photos to existing products in one batch — ideal when onboarding a shop that already has a catalogue and pictures.</p>
        </div>
        <button className="btn btn-secondary" onClick={downloadTemplate}><Download size={17} /> Download CSV schema</button>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div><h2>Photo-to-product schema</h2><p className="muted">CSV columns: <code>sku,product_name,image_file</code> (or <code>product_id</code>). All are optional except <code>image_file</code>.</p></div>
        </div>
        <div style={{ padding: '0 20px 20px' }}>
          <div className="grid-3" style={{ gap: 14 }}>
            <div className="info-tile"><strong>1 · Match by CSV</strong><p className="muted">Use <code>sku</code> (best), <code>product_id</code> or <code>product_name</code> to pair any photo filename with a product.</p></div>
            <div className="info-tile"><strong>2 · Or auto-match</strong><p className="muted">Without a CSV, a photo named <code>ELY-00001.jpg</code> or <code>crimson-flow-gown.png</code> is matched by SKU or product name.</p></div>
            <div className="info-tile"><strong>3 · Preview then apply</strong><p className="muted">Only JPG, PNG, WebP and GIF up to 5 MB each (max 100 per batch). Nothing changes until you click Apply.</p></div>
          </div>
        </div>
      </div>

      <div className="card">
        <div
          className={`upload-dropzone ${dragOver ? 'drag-over' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => { event.preventDefault(); setDragOver(false); addPhotos(event.dataTransfer.files); }}
        >
          <ImagePlus size={34} />
          <h3>Drop product photos here</h3>
          <p className="muted">or click to browse — multiple JPG, PNG, WebP or GIF files at once</p>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
            multiple
            onChange={(event) => { addPhotos(event.target.files); event.target.value = ''; }}
            aria-label="Select product photos"
          />
        </div>

        <div style={{ padding: '18px 20px', display: 'grid', gap: 14 }}>
          <div className="row-actions" style={{ flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
              <FileSpreadsheet size={17} /> {mapping ? mapping.name : 'Attach CSV mapping (optional)'}
              <input
                type="file"
                accept=".csv,text/csv"
                style={{ display: 'none' }}
                onChange={(event) => { setMapping(event.target.files?.[0] || null); setReport(null); }}
              />
            </label>
            {mapping && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMapping(null)}><X size={15} /> Remove CSV</button>
            )}
            <label className="check-inline">
              <input type="checkbox" checked={overwrite} onChange={(event) => setOverwrite(event.target.checked)} />
              Replace photos on products that already have one
            </label>
          </div>

          {photos.length > 0 && (
            <div>
              <div className="row-actions" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>{photos.length} photo{photos.length === 1 ? '' : 's'} selected</strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPhotos([]); setReport(null); }}>Clear all</button>
              </div>
              <div className="photo-chips">
                {photos.map((file, index) => (
                  <span className="photo-chip" key={`${file.name}-${index}`} title={file.name}>
                    {file.name}
                    <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setPhotos((list) => list.filter((_, i) => i !== index))}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {error && <div className="error-banner"><AlertCircle size={16} /> {error}</div>}

          <div className="row-actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" disabled={!photos.length || Boolean(busy)} onClick={() => submit(true)}>
              {busy === 'preview' ? <Spinner size={16} label="Matching…" /> : <ShieldCheck size={17} />} Preview matches
            </button>
            <button type="button" className="btn btn-primary" disabled={!photos.length || Boolean(busy) || (summary && summary.matched === 0)} onClick={() => submit(false)}>
              {busy === 'apply' ? <Spinner size={16} label="Uploading…" /> : <Upload size={17} />}
              {summary ? `Apply ${summary.matched} photo${summary.matched === 1 ? '' : 's'}` : 'Upload & attach photos'}
            </button>
          </div>
        </div>
      </div>

      {report && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="card-header">
            <div>
              <h2>{summary.dry_run ? 'Preview results' : 'Upload results'}</h2>
              <p className="muted">{report.message}</p>
            </div>
            <div className="row-actions" style={{ gap: 8 }}>
              <span className="badge badge-success">{summary.matched} matched</span>
              <span className="badge badge-warning">{summary.unmatched} unmatched</span>
              <span className="badge badge-muted">{summary.skipped_existing} skipped</span>
              {summary.invalid > 0 && <span className="badge badge-danger">{summary.invalid} invalid</span>}
            </div>
          </div>
          {results.length === 0 ? (
            <EmptyState icon={ImagePlus} title="Nothing to report" description="Select photos and run a preview." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Photo file</th><th>Matched product</th><th>Match by</th><th>Status</th><th>Image</th></tr>
                </thead>
                <tbody>
                  {results.map((row, index) => (
                    <tr key={`${row.file}-${index}`}>
                      <td><strong>{row.file}</strong></td>
                      <td>
                        {row.product_name ? <><strong>{row.product_name}</strong>{row.sku && <small className="block muted mono">{row.sku}</small>}</> : <span className="muted">—</span>}
                        {row.reason && <small className="block muted">{row.reason}</small>}
                      </td>
                      <td className="muted">{row.match_method ? row.match_method.replace('_', ' ') : '—'}</td>
                      <td>
                        <span className={`badge ${row.status === 'applied' || row.status === 'matched' ? 'badge-success' : row.status === 'skipped_existing' ? 'badge-muted' : 'badge-warning'}`}>
                          {STATUS_LABELS[row.status] || row.status}
                        </span>
                      </td>
                      <td>
                        {row.image_url
                          ? <img src={row.image_url} alt="" style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 6 }} />
                          : row.current_url
                            ? <img src={row.current_url} alt="" style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 6, opacity: 0.5 }} />
                            : <span className="muted">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {summary && !summary.dry_run && summary.applied > 0 && (
            <div style={{ padding: '14px 20px' }}>
              <span className="muted"><CheckCircle2 size={15} style={{ verticalAlign: 'middle' }} /> Photos are live in the POS and online storefront immediately.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
