/**
 * cPanel deployment builder.
 * Run from cPanel Node.js Selector ("Run JS script") or via .cpanel.yml.
 * Installs dependencies and builds the sales website, POS app and storefront.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const nodeVenvBin = path.join(os.homedir(), 'nodevenv', 'elytepos', '22', 'bin');
if (fs.existsSync(nodeVenvBin) && !process.env.PATH.split(path.delimiter).includes(nodeVenvBin)) {
  process.env.PATH = nodeVenvBin + path.delimiter + process.env.PATH;
}
const logFile = path.join(os.homedir(), 'elytepos_build.log');
const lines = [];

function log(text) {
  const line = `[${new Date().toISOString()}] ${text}`;
  lines.push(line);
  console.log(line);
  fs.writeFileSync(logFile, lines.join('\n') + '\n');
}

function step(command, cwd) {
  log(`$ cd ${cwd} && ${command}`);
  try {
    const out = execSync(command, { cwd, stdio: 'pipe', encoding: 'utf8', timeout: 10 * 60 * 1000 });
    if (out.trim()) log(out.trim().slice(-4000));
  } catch (error) {
    log(`FAILED: ${error.message}`);
    if (error.stdout) log(String(error.stdout).slice(-4000));
    if (error.stderr) log(String(error.stderr).slice(-4000));
    process.exit(1);
  }
}

try {
  log('Starting ElytePOS cPanel build');
  log(`Node ${process.version}, npm on PATH: ${execSync('npm -v', { encoding: 'utf8' }).trim()}`);
  step('npm ci --include=dev --no-audit --no-fund', root);
  step('npm run build', root);
  step('npm ci --include=dev --no-audit --no-fund', path.join(root, 'pos'));
  step('npm run build', path.join(root, 'pos'));
  step('npx vite build --config vite.store.config.js', path.join(root, 'pos'));
  const downloads = path.join(os.homedir(), 'elytepos-downloads');
  if (fs.existsSync(downloads)) {
    fs.mkdirSync(path.join(root, 'public', 'downloads'), { recursive: true });
    for (const file of fs.readdirSync(downloads)) {
      if (/\.exe$/i.test(file)) {
        fs.copyFileSync(path.join(downloads, file), path.join(root, 'public', 'downloads', file));
        log(`Copied installer ${file}`);
      }
    }
  }
  for (const dir of [root, path.join(root, 'pos')]) {
    fs.mkdirSync(path.join(dir, 'tmp'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'tmp', 'restart.txt'), String(Date.now()));
  }
  log('BUILD COMPLETE');
} catch (error) {
  log(`FATAL: ${error.message}`);
  process.exit(1);
}
