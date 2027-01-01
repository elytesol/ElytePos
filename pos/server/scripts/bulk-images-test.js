import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dir = path.join(os.tmpdir(), `elytepos-images-${Date.now()}`);
fs.mkdirSync(dir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dir;

const { startServer } = await import('../src/index.js');
const { closeDatabase } = await import('../src/db/database.js');
const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;
let checks = 0;

function check(label, condition, extra = '') {
  checks++;
  if (!condition) throw new Error(`Failed: ${label} ${extra}`);
  console.log(`  ok  ${label}`);
}

// Minimal 1x1 PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function login(username, password) {
  const r = await fetch(`${base}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password })
  });
  return (await r.json()).token;
}

async function bulk(token, { photos, mappingText = '', dryRun = true, overwrite = false }) {
  const body = new FormData();
  for (const photo of photos) body.append('photos', new Blob([photo.buffer], { type: photo.type }), photo.name);
  if (mappingText) body.append('mapping_csv', mappingText);
  body.append('dry_run', dryRun ? 'true' : 'false');
  body.append('overwrite', overwrite ? 'true' : 'false');
  const r = await fetch(`${base}/products/images/bulk`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

try {
  const token = await login('admin', 'admin123');
  const cashierToken = await login('cashier', 'cashier123');

  const template = await fetch(`${base}/products/images/template`, { headers: { Authorization: `Bearer ${token}` } });
  const templateText = await template.text();
  check('CSV template downloadable', template.status === 200 && templateText.startsWith('sku,product_name,image_file'));

  const created = [];
  for (const [sku, name] of [['PHOTO-1', 'Velvet Blazer'], ['PHOTO-2', 'Silk Scarf']]) {
    const r = await fetch(`${base}/products`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sku, name, selling_price: 1000, cost_price: 600, stock_quantity: 5 })
    });
    created.push((await r.json()).data);
  }
  check('test products created', created.length === 2 && created.every((p) => p.id));

  const csv = 'sku,product_name,image_file\r\nPHOTO-1,Velvet Blazer,blazer-custom-name.png\r\n';
  const batch = [
    { name: 'blazer-custom-name.png', buffer: PNG, type: 'image/png' },
    { name: 'PHOTO-2.jpg', buffer: PNG, type: 'image/jpeg' },
    { name: 'unknown-item.png', buffer: PNG, type: 'image/png' },
    { name: 'malware.svg', buffer: Buffer.from('<svg onload="alert(1)"></svg>'), type: 'image/svg+xml' }
  ];

  const denied = await bulk(cashierToken, { photos: [batch[0]] });
  check('cashier cannot upload product photos', denied.status === 403);

  const preview = await bulk(token, { photos: batch, mappingText: csv, dryRun: true });
  check('dry-run preview matches CSV + auto filename', preview.status === 200 &&
    preview.body.summary.matched === 2 && preview.body.summary.unmatched === 1 && preview.body.summary.invalid === 1,
    JSON.stringify(preview.body.summary));
  check('preview does not modify products', (await (await fetch(`${base}/products/${created[0].id}`, { headers: { Authorization: `Bearer ${token}` } })).json()).data.image_url === '');

  const applied = await bulk(token, { photos: batch, mappingText: csv, dryRun: false });
  check('apply saves 2 photos', applied.status === 200 && applied.body.summary.applied === 2, JSON.stringify(applied.body.summary));

  const p1 = (await (await fetch(`${base}/products/${created[0].id}`, { headers: { Authorization: `Bearer ${token}` } })).json()).data;
  const p2 = (await (await fetch(`${base}/products/${created[1].id}`, { headers: { Authorization: `Bearer ${token}` } })).json()).data;
  check('CSV-mapped product image saved', p1.image_url.startsWith('/uploads/products/') && p1.image_url.endsWith('.png'));
  check('auto-matched product image saved', p2.image_url.startsWith('/uploads/products/') && p2.image_url !== p1.image_url);
  const imageRes = await fetch(`http://127.0.0.1:${port}${p1.image_url}`);
  check('uploaded image served', imageRes.status === 200 && imageRes.headers.get('content-type')?.includes('image/png'));

  const skip = await bulk(token, { photos: [{ name: 'blazer-custom-name.png', buffer: PNG, type: 'image/png' }], mappingText: csv, dryRun: false, overwrite: false });
  check('existing photo skipped unless overwrite', skip.body.summary.skipped_existing === 1);
  const overwritten = await bulk(token, { photos: [{ name: 'blazer-custom-name.png', buffer: PNG, type: 'image/png' }], mappingText: csv, dryRun: false, overwrite: true });
  check('overwrite replaces existing photo', overwritten.body.summary.applied === 1);

  const audit = await (await fetch(`${base}/audit?limit=50`, { headers: { Authorization: `Bearer ${token}` } })).json();
  check('bulk uploads audited', (audit.data || []).some((row) => row.action === 'UPLOAD' && row.entity === 'products'));

  console.log(`\nALL ${checks} BULK-IMAGE CHECKS PASSED`);
} finally {
  server.close();
  closeDatabase();
  fs.rmSync(dir, { recursive: true, force: true });
}
