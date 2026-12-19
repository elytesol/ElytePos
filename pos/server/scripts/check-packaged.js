const base = `http://127.0.0.1:${process.env.CHECK_PORT || 37891}/api`;

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

const health = await request('/health');
const { token } = await request('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } });
const products = await request('/products?limit=1', { token });
const product = products.data[0];
const sale = await request('/sales', {
  method: 'POST',
  token,
  body: { items: [{ product_id: product.id, quantity: 1 }], payments: [{ method: 'CASH', amount: product.selling_price }] }
});
const response = await fetch(`${base}/sales/${sale.data.id}/receipt?format=html`, { headers: { Authorization: `Bearer ${token}` } });
const html = await response.text();
const storeName = html.match(/<h1>([^<]*)<\/h1>/)?.[1];
const powered = html.includes('Powered by Elytesol Limited');
const contact = html.includes('elytesol.com') && html.includes('0729161741');

if (!powered || !contact) throw new Error('Packaged app is missing the new receipt branding');
const branches = await request('/branches', { token });
if (!branches.data.some(b => b.is_main)) throw new Error('Packaged app has no main branch');
console.log('Packaged app verified:', {
  health: health.name,
  invoice: sale.data.invoice_no,
  storeName,
  powered,
  contact,
  branches: branches.data.map(b => b.name).join(', ')
});
