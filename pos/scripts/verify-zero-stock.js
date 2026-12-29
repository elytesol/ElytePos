import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const userData = path.join(os.tmpdir(), `elytepos-zero-${Date.now()}`);
fs.mkdirSync(userData, { recursive: true });
const port = 37997;
const exe = path.resolve('../us/ElytePOS-BeeHoney-ZeroStock.exe');
const logFile = path.join(os.tmpdir(), `elytepos-zero-log-${Date.now()}.txt`);
const logFd = fs.openSync(logFile, 'w');
const app = spawn(exe, [`--user-data-dir=${userData}`], {
  env: { ...process.env, ELYTEPOS_PORT: String(port) },
  stdio: ['ignore', logFd, logFd]
});

const base = `http://127.0.0.1:${port}/api`;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  let ready = false;
  for (let i = 0; i < 30; i++) {
    try { if ((await fetch(`${base}/health`)).ok) { ready = true; break; } } catch { /* starting */ }
    await wait(1000);
  }
  if (!ready) { console.error(fs.readFileSync(logFile, 'utf8')); throw new Error('Zero-stock app did not start'); }
  const login = await (await fetch(`${base}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'BeeHoney2026' })
  })).json();
  const h = { Authorization: `Bearer ${login.token}` };
  const p = await (await fetch(`${base}/products?limit=1`, { headers: h })).json();
  const v = await (await fetch(`${base}/stock/valuation`, { headers: h })).json();
  const u = await (await fetch(`${base}/users`, { headers: h })).json();
  console.log({ products: p.pagination.total, units: v.data.units, users: u.data.length, stockZero: v.data.units === 0 });
  if (p.pagination.total !== 83 || v.data.units !== 0) throw new Error('Unexpected zero-stock state');
} finally {
  app.kill();
  try { spawn('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* ignore */ }
  try { fs.rmSync(userData, { recursive: true, force: true }); } catch { /* ignore */ }
}
