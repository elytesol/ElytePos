import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const userData = path.join(os.tmpdir(), `elytepos-bee-app-${Date.now()}`);
fs.mkdirSync(userData, { recursive: true });
const port = 37996;
const exe = path.resolve('release/win-unpacked/ElytePOS.exe');

const app = spawn(exe, [`--user-data-dir=${userData}`], {
  env: { ...process.env, ELYTEPOS_PORT: String(port) },
  stdio: 'ignore'
});

const base = `http://127.0.0.1:${port}/api`;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  let ready = false;
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) { ready = true; break; }
    } catch { /* still starting */ }
    await wait(1000);
  }
  if (!ready) throw new Error('Packaged app did not start');

  const login = await (await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'BeeHoney2026' })
  })).json();
  if (!login.token) throw new Error(`Admin login failed: ${JSON.stringify(login)}`);

  const headers = { Authorization: `Bearer ${login.token}` };
  const products = await (await fetch(`${base}/products?limit=1`, { headers })).json();
  const users = await (await fetch(`${base}/users`, { headers })).json();
  const settings = await (await fetch(`${base}/settings`, { headers })).json();

  console.log('Packaged Bee Honey app verified:', {
    products: products.pagination.total,
    users: users.data.length,
    username: users.data[0]?.username,
    role: users.data[0]?.role_name,
    businessName: settings.data.businessName,
    businessType: settings.data.businessType
  });
  if (products.pagination.total !== 83) throw new Error('Unexpected product count');
  if (users.data.length !== 1) throw new Error('Demo accounts still present');
  if (settings.data.businessName !== 'Bee Honey') throw new Error('Wrong business name');
} finally {
  app.kill();
  try { spawn('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* ignore */ }
  try { fs.rmSync(userData, { recursive: true, force: true }); } catch { /* file may still be locked briefly */ }
}
