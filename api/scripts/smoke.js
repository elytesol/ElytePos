/**
 * End-to-end smoke test for the ElytePOS website API.
 * Usage: node api/scripts/smoke.js
 */
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

process.env.NODE_ENV = process.env.NODE_ENV || 'development';
process.env.DEMO_MODE = 'true';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'smoke-test-secret';
process.env.WEBSITE_DATA_DIR = path.join(os.tmpdir(), `elytepos-smoke-${Date.now()}-${process.pid}`);

const { startServer, stopServerResources } = await import('../index.js');

const server = startServer(0);
if (!server.listening) await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function request(method, endpoint, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${endpoint}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json;
  try { json = await res.json(); } catch { json = {}; }
  return { status: res.status, json };
}

const tokenOf = (json) => json.token || (json.data && json.data.token);
const dataOf = (json) => (json.data !== undefined ? json.data : json);

try {
  // Reference data + seeded admin.
  const adminLogin = await request('POST', '/api/auth/login', {
    body: { email: 'admin@elytepos.com', password: 'admin123' },
  });
  check('admin login', adminLogin.status === 200 && !!tokenOf(adminLogin.json), `status ${adminLogin.status}`);
  const adminToken = tokenOf(adminLogin.json);

  const plans = await request('GET', '/api/plans');
  const planList = dataOf(plans.json);
  check('GET /plans', plans.status === 200 && Array.isArray(planList) && planList.length === 4,
    `${Array.isArray(planList) ? planList.length : '?'} plans`);

  const types = await request('GET', '/api/business-types');
  const typeList = dataOf(types.json);
  check('GET /business-types', types.status === 200 && Array.isArray(typeList) && typeList.length === 11,
    `${Array.isArray(typeList) ? typeList.length : '?'} types`);

  // Client registration + login.
  const email = `smoke-${Date.now()}@example.com`;
  const registered = await request('POST', '/api/auth/register', {
    body: { name: 'Smoke Client', email, phone: '0712345678', password: 'client123', company: 'Smoke Ltd' },
  });
  check('client register', registered.status === 201 && !!tokenOf(registered.json), `status ${registered.status}`);
  const clientToken = tokenOf(registered.json);

  const clientLogin = await request('POST', '/api/auth/login', {
    body: { email, password: 'client123' },
  });
  check('client login', clientLogin.status === 200 && !!tokenOf(clientLogin.json), `status ${clientLogin.status}`);

  const me = await request('GET', '/api/auth/me', { token: clientToken });
  check('GET /auth/me', me.status === 200 && dataOf(me.json).client?.email === email, `status ${me.status}`);

  // Demo checkout.
  const plan = planList.find((p) => p.tier === 'standard') || planList[0];
  const checkout = await request('POST', '/api/checkout/stk', {
    token: clientToken,
    body: {
      plan_id: plan.id, business_type: 'mini-supermarket', platform: 'windows',
      duration_months: 12, phone: '0712345678', name: 'Smoke Client', email,
    },
  });
  const orderId = checkout.json.order_id || (checkout.json.data && checkout.json.data.id);
  check('demo checkout STK', checkout.status === 200 && checkout.json.demo === true && !!orderId,
    `order ${orderId}`);
  const expectedAmount = Math.round(plan.monthly_price * 12 * 0.75 * 100) / 100;
  check('checkout amount (12mo 25% off)', checkout.json.amount === expectedAmount,
    `${checkout.json.amount} vs ${expectedAmount}`);

  const pending = await request('GET', `/api/checkout/status/${orderId}`);
  check('order pending before confirm', pending.json.status === 'pending', `status ${pending.json.status}`);

  const confirmed = await request('POST', '/api/mpesa/demo-confirm', {
    body: { order_id: orderId, mpesa_receipt: 'SMOKE-RECEIPT' },
  });
  const licenseKey = confirmed.json.license_key || (confirmed.json.data && confirmed.json.data.license_key);
  check('demo confirm', confirmed.status === 200 && !!licenseKey, `licence ${licenseKey}`);

  const paid = await request('GET', `/api/checkout/status/${orderId}`);
  check('order paid after confirm', paid.json.status === 'paid' && paid.json.license_key === licenseKey,
    `status ${paid.json.status}`);
  check('windows order returns download link', Boolean(paid.json.download?.windows), JSON.stringify(paid.json.download));

  const onlineCheckout = await request('POST', '/api/checkout/stk', {
    token: clientToken,
    body: {
      plan_id: plan.id, business_type: 'pharmacy', platform: 'online',
      duration_months: 1, phone: '0712345678', name: 'Smoke Client', email,
    },
  });
  const onlineOrderId = onlineCheckout.json.order_id || (onlineCheckout.json.data && onlineCheckout.json.data.id);
  const onlineConfirmed = await request('POST', '/api/mpesa/demo-confirm', { body: { order_id: onlineOrderId } });
  const hosted = onlineConfirmed.json.hosted || (onlineConfirmed.json.data && onlineConfirmed.json.data.hosted);
  check('online order creates hosted login',
    Boolean(hosted?.email && hosted?.password && hosted?.url), JSON.stringify(hosted));
  const onlineStatus = await request('GET', `/api/checkout/status/${onlineOrderId}`);
  check('online status returns hosted login',
    Boolean(onlineStatus.json.hosted?.email) && onlineStatus.json.download === undefined,
    JSON.stringify(onlineStatus.json.hosted));

  // Licence verification / binding / heartbeat.
  const verify = await request('GET', `/api/license/verify?key=${encodeURIComponent(licenseKey)}&machine=SMOKE-PC-1`);
  check('licence verify valid', verify.status === 200 && verify.json.valid === true && verify.json.plan === plan.name,
    `valid=${verify.json.valid}, plan=${verify.json.plan}`);

  const wrongMachine = await request('GET', `/api/license/verify?key=${encodeURIComponent(licenseKey)}&machine=OTHER-PC`);
  check('licence bound to other machine rejected',
    wrongMachine.json.valid === false && wrongMachine.json.message === 'Licence is registered to another computer',
    wrongMachine.json.message);

  const heartbeat = await request('POST', '/api/license/heartbeat', {
    body: { key: licenseKey, machine: 'SMOKE-PC-1', app_version: '1.0.0' },
  });
  check('licence heartbeat', heartbeat.json.valid === true, `valid=${heartbeat.json.valid}`);

  const unknown = await request('GET', '/api/license/verify?key=ELYTE-DOES-NOT-EXIST');
  check('unknown licence rejected', unknown.json.valid === false, unknown.json.message);

  // Client portal.
  const licenses = await request('GET', '/api/client/licenses', { token: clientToken });
  check('GET /client/licenses', dataOf(licenses.json).length >= 1, `${dataOf(licenses.json).length} licences`);

  const orders = await request('GET', '/api/client/orders', { token: clientToken });
  check('GET /client/orders', dataOf(orders.json).length >= 1, `${dataOf(orders.json).length} orders`);

  const mpesa = await request('GET', '/api/client/mpesa', { token: clientToken });
  check('GET /client/mpesa', mpesa.status === 200 && typeof dataOf(mpesa.json).configured === 'boolean',
    `configured=${dataOf(mpesa.json).configured}`);

  const saved = await request('PUT', '/api/client/mpesa', {
    token: clientToken,
    body: { shortcode: '174379', consumer_key: 'key', consumer_secret: 'secret', passkey: 'pass', env: 'sandbox' },
  });
  check('PUT /client/mpesa', saved.status === 200 && dataOf(saved.json).consumer_key === '********',
    `masked=${dataOf(saved.json).consumer_key}`);

  const apiKey = await request('POST', '/api/client/api-keys', { token: clientToken, body: { label: 'POS' } });
  const createdKey = dataOf(apiKey.json);
  check('POST /client/api-keys', apiKey.status === 201 && !!createdKey.key && !!createdKey.prefix, `prefix=${createdKey.prefix}`);

  const apiKeys = await request('GET', '/api/client/api-keys', { token: clientToken });
  check('GET /client/api-keys', dataOf(apiKeys.json).length >= 1, `${dataOf(apiKeys.json).length} keys`);

  // Admin endpoints.
  const overview = await request('GET', '/api/admin/overview', { token: adminToken });
  check('GET /admin/overview', overview.status === 200 && dataOf(overview.json).paid_orders >= 2,
    `paid=${dataOf(overview.json).paid_orders}`);

  const adminOrders = await request('GET', '/api/admin/orders', { token: adminToken });
  check('GET /admin/orders', Array.isArray(dataOf(adminOrders.json)), `${dataOf(adminOrders.json).length} orders`);

  const adminClients = await request('GET', '/api/admin/clients', { token: adminToken });
  check('GET /admin/clients', Array.isArray(dataOf(adminClients.json)), `${dataOf(adminClients.json).length} clients`);

  const adminLicenses = await request('GET', '/api/admin/licenses', { token: adminToken });
  check('GET /admin/licenses', Array.isArray(dataOf(adminLicenses.json)), `${dataOf(adminLicenses.json).length} licences`);

  const licenseId = adminLicenses.json.data.find((l) => l.license_key === licenseKey).id;
  const suspended = await request('POST', `/api/admin/licenses/${licenseId}/suspend`, { token: adminToken });
  check('suspend licence', suspended.status === 200 && dataOf(suspended.json).status === 'suspended',
    `status=${dataOf(suspended.json).status}`);

  const invalidWhileSuspended = await request('GET', `/api/license/verify?key=${encodeURIComponent(licenseKey)}`);
  check('suspended licence invalid', invalidWhileSuspended.json.valid === false,
    invalidWhileSuspended.json.message);

  const reinstated = await request('POST', `/api/admin/licenses/${licenseId}/reinstate`, { token: adminToken });
  check('reinstate licence', reinstated.status === 200 && dataOf(reinstated.json).status === 'active',
    `status=${dataOf(reinstated.json).status}`);

  const reminders = await request('POST', '/api/admin/reminders/run', { token: adminToken });
  check('POST /admin/reminders/run', reminders.status === 200 && typeof reminders.json.sent === 'number',
    `sent=${reminders.json.sent}`);

  const forbidden = await request('GET', '/api/admin/overview', { token: clientToken });
  check('admin route rejects client', forbidden.status === 403, `status ${forbidden.status}`);

  const unknownRoute = await request('GET', '/api/no-such-endpoint');
  check('unknown API route is JSON 404', unknownRoute.status === 404 && unknownRoute.json.success === false,
    `status ${unknownRoute.status}`);
} catch (err) {
  check('smoke test execution', false, err.stack || err.message);
} finally {
  await new Promise((resolve) => server.close(resolve));
  stopServerResources();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) {
  console.log('Failed checks:', failed.map((f) => f.name).join(', '));
  process.exit(1);
}
process.exit(0);
