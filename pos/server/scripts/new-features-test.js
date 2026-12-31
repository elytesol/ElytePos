import 'dotenv/config';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dir = path.join(os.tmpdir(), `elytepos-new-${Date.now()}`);
fs.mkdirSync(dir, { recursive: true });
process.env.ELYTEPOS_DATA_DIR = dir;
process.env.ELYTEPOS_BUSINESS_TYPE = 'restaurant';

const { startServer } = await import('../src/index.js');
const { closeDatabase } = await import('../src/db/database.js');
const { server, port } = await startServer({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${port}/api`;
let token;
let checks = 0;

async function call(ep, { method = 'GET', body, auth = true } = {}) {
  const r = await fetch(base + ep, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
function check(label, condition, extra = '') {
  checks++;
  if (!condition) throw new Error(`Failed: ${label} ${extra}`);
  console.log(`  ok  ${label}`);
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  token = (await call('/auth/login', { method: 'POST', auth: false, body: { username: 'admin', password: 'admin123' } })).body.token;

  // Restaurant catalogue & portioning
  const prods = (await call('/products?limit=100')).body.data;
  const portioned = prods.filter(p => p.is_portioned === 1 && Array.isArray(p.portions) && p.portions.length > 1);
  check('restaurant catalogue seeded', prods.length >= 30, `(${prods.length})`);
  check('portioned products seeded', portioned.length >= 10, `(${portioned.length})`);

  // Product pictures
  const edited = await call(`/products/${prods[0].id}`, {
    method: 'PUT', body: { image_url: '/uploads/test.png', is_portioned: 1, portions: [{ name: 'Half', multiplier: 0.5 }, { name: 'Full', multiplier: 1 }] }
  });
  check('product image & portions saved', edited.body.data?.image_url === '/uploads/test.png' && edited.body.data?.portions?.length === 2);

  // M-Pesa Daraja settings (demo mode)
  const mpesaPut = await call('/settings/mpesa', { method: 'PUT', body: { env: 'demo', enabled: true, stk_enabled: true, shortcode: '174379', passkey: 'test', consumer_key: 'key123456789', consumer_secret: 'secret123456789' } });
  check('M-Pesa settings saved', mpesaPut.status === 200 && mpesaPut.body.data?.enabled === true);
  const mpesaGet = await call('/settings/mpesa');
  check('M-Pesa secrets masked', mpesaGet.body.data?.consumer_key?.includes('••••'), JSON.stringify(mpesaGet.body.data));
  const testStk = await call('/settings/mpesa/test', { method: 'POST', body: { phone: '0712345678', amount: 5 } });
  check('M-Pesa test STK works in demo mode', testStk.status === 200 && testStk.body.data?.mode === 'demo');

  // Shift mandatory setting off for this test
  await call('/settings', { method: 'PUT', body: { requireShift: false } });

  // STK push sale
  const stkSale = await call('/sales', {
    method: 'POST',
    body: {
      stk_push: true, stk_phone: '0712345678',
      items: [{ product_id: portioned[0].id, quantity: 1, portion_name: 'Half', unit_price: Math.round(portioned[0].selling_price * 0.5) }],
      payments: []
    }
  });
  check('STK push sale created', stkSale.status === 201 && stkSale.body.stk?.checkout_request_id, JSON.stringify(stkSale.body).slice(0, 250));
  check('STK sale pending', stkSale.body.data?.mpesa_status === 'PENDING');
  await wait(2000);
  const saleAfter = await call(`/sales/${stkSale.body.data.id}`);
  check('demo STK callback settles sale', saleAfter.body.data?.mpesa_status === 'PAID' && saleAfter.body.data?.payment_status === 'PAID', JSON.stringify(saleAfter.body.data?.mpesa_status));

  // Storefront catalog & themes
  const catalog = await call('/store/catalog', { auth: false });
  check('storefront catalog reads POS inventory', catalog.status === 200 && catalog.body.products.length > 10);
  check('5 themes available', Array.isArray(catalog.body.themes) && catalog.body.themes.length === 5);
  const themes = await call('/store/themes', { auth: false });
  check('themes endpoint', themes.body.themes.length === 5);

  // Store setup
  const setup = await call('/store/admin/settings', {
    method: 'PUT',
    body: { business_name: 'Bee Honey Kitchen', tagline: 'Fresh & delicious', address: 'Nairobi', phone: '0729161741', theme: 'sunset', slider_style: 'restaurant', mpesa_paybill: '123456', whatsapp_number: '254729161741', delivery_fee: 100 }
  });
  check('store setup saved', setup.status === 200 && setup.body.data?.theme === 'sunset');
  const catalog2 = await call('/store/catalog', { auth: false });
  check('storefront reflects new settings', catalog2.body.store.business_name === 'Bee Honey Kitchen' && catalog2.body.store.theme === 'sunset');

  // Place order on storefront
  const beforeStock = (await call(`/products/${prods[0].id}`)).body.data.stock_quantity;
  const order = await call('/store/orders', {
    method: 'POST', auth: false,
    body: {
      customer_name: 'Jane Doe', customer_phone: '0711222333', customer_address: 'Kilimani',
      payment_method: 'MPESA', payment_reference: 'WEB-REF-1',
      items: [{ product_id: prods[0].id, quantity: 2 }]
    }
  });
  check('store order created', order.status === 201 && order.body.status === 'pending', JSON.stringify(order.body).slice(0, 250));
  const orderNo = order.body.order_no;
  const afterStock = (await call(`/products/${prods[0].id}`)).body.data.stock_quantity;
  check('store order reduces POS stock', afterStock === beforeStock - 2, `${beforeStock} -> ${afterStock}`);

  // Status progression with timestamps
  for (const status of ['processing', 'dispatched', 'delivered']) {
    const upd = await call(`/store/admin/orders/${order.body.id || 1}/status`, { method: 'POST', body: { status } });
    // find correct id from admin list if needed
    if (upd.status !== 200) {
      const list = await call('/store/admin/orders');
      const found = list.body.data.find(o => o.order_no === orderNo);
      const retry = await call(`/store/admin/orders/${found.id}/status`, { method: 'POST', body: { status } });
      check(`status -> ${status}`, retry.status === 200 && retry.body.data?.status === status);
    } else check(`status -> ${status}`, upd.body.data?.status === status);
  }
  const track = await call(`/store/orders/${orderNo}`, { auth: false });
  check('tracking has 4 timestamped events', track.body.events.length === 4, JSON.stringify(track.body.events.map(e => e.status)));
  check('tracking includes WhatsApp links', Boolean(track.body.whatsapp || track.body.store?.whatsapp_number));

  const detail = await call(`/store/products/${prods[0].id}`, { auth: false });
  check('product detail endpoint', detail.status === 200 && detail.body.product?.id === prods[0].id && Array.isArray(detail.body.related));
  const lookup = await call('/store/orders/lookup', { method: 'POST', auth: false, body: { order_no: orderNo, phone: '0711222333' } });
  check('customer order lookup by phone', lookup.status === 200 && lookup.body.order?.order_no === orderNo);
  const badLookup = await call('/store/orders/lookup', { method: 'POST', auth: false, body: { order_no: orderNo, phone: '0799000000' } });
  check('customer order lookup rejects wrong phone', badLookup.status === 404);

  console.log(`\nALL ${checks} NEW-FEATURE CHECKS PASSED`);
} catch (error) {
  console.error('\nNEW-FEATURE TEST FAILED:', error.message);
  process.exitCode = 1;
} finally {
  await new Promise(resolve => server.close(resolve));
  closeDatabase();
  fs.rmSync(dir, { recursive: true, force: true });
}
