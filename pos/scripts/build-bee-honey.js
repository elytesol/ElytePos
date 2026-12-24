import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const editionFile = path.join(root, 'server', 'src', 'config', 'edition.json');

const edition = {
  edition: 'bee-honey',
  businessName: 'Bee Honey',
  businessType: 'bee-honey',
  singleAdminOnly: false,
  requireShift: true,
  adminUsername: 'admin',
  adminPassword: 'BeeHoney2026',
  accounts: [
    ['admin', 'Super User', 'admin@beehoney.co.ke', '0729161741', 'BeeHoney2026', 'superuser'],
    ['administrator', 'Administrator', 'administrator@beehoney.co.ke', '0729161741', 'BeeAdmin2026', 'administrator'],
    ['manager', 'Shift Manager', 'manager@beehoney.co.ke', '', 'BeeManager2026', 'manager'],
    ['cashier', 'Cashier', 'cashier@beehoney.co.ke', '', 'BeeCashier2026', 'cashier'],
    ['stockkeeper', 'Stock Keeper', 'stock@beehoney.co.ke', '', 'BeeStock2026', 'stockkeeper']
  ]
};

fs.writeFileSync(editionFile, JSON.stringify(edition, null, 2) + '\n');
console.log('Building Bee Honey edition with the transcribed stock list, shifts, expenses and role accounts.');
try {
  execSync('npm.cmd run dist', { cwd: root, stdio: 'inherit', shell: true });
} finally {
  fs.rmSync(editionFile, { force: true });
  console.log('Removed temporary edition.json — source stays general-purpose.');
}
