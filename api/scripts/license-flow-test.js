import 'dotenv/config';

const SITE = 'http://127.0.0.1:3000/api';
const POS = 'http://127.0.0.1:3001/api';
const KEY = 'ELYTE-STANDARD-4713-F97C';

async function call(base, path, { method = 'GET', token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

const admin = await call(SITE, '/auth/login', { method: 'POST', body: { email: 'admin@elytepos.com', password: 'admin123' } });
if (admin.status !== 200) throw new Error(`Website admin login failed: ${JSON.stringify(admin.payload)}`);
const adminToken = admin.payload.token;

const licenses = await call(SITE, '/admin/licenses', { token: adminToken });
const licence = licenses.payload.data.find(row => row.license_key === KEY);
if (!licence) throw new Error('Demo licence not found in website admin');

const before = await call(POS, '/license/status');
console.log('Before:', before.payload.data.status, '| enforced:', before.payload.data.enforced);

await call(SITE, `/admin/licenses/${licence.id}/suspend`, { method: 'POST', token: adminToken });
await call(POS, '/license/refresh', { method: 'POST' });
const suspended = await call(POS, '/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } });
const posToken = suspended.payload.token;
const blocked = await call(POS, '/customers', { method: 'POST', token: posToken, body: { name: 'Should be blocked' } });
console.log('Write while suspended:', blocked.status, blocked.payload.code || blocked.payload.message);
if (blocked.status !== 403 || blocked.payload.code !== 'LICENSE_INACTIVE') throw new Error('Suspended POS accepted a write');

await call(SITE, `/admin/licenses/${licence.id}/reinstate`, { method: 'POST', token: adminToken });
await call(POS, '/license/refresh', { method: 'POST' });
const restored = await call(POS, '/customers', { method: 'POST', token: posToken, body: { name: `Licence test ${Date.now()}` } });
console.log('Write after reinstatement:', restored.status);
if (restored.status !== 201) throw new Error(`POS write still blocked: ${JSON.stringify(restored.payload)}`);

console.log('\nLICENSE FLOW PASSED');
