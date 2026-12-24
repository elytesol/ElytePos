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
  singleAdminOnly: true,
  adminUsername: 'admin',
  adminPassword: 'BeeHoney2026'
};

fs.writeFileSync(editionFile, JSON.stringify(edition, null, 2) + '\n');
console.log('Building Bee Honey edition with only the transcribed stock list and a single admin account.');
try {
  execSync('npm.cmd run dist', { cwd: root, stdio: 'inherit', shell: true });
} finally {
  fs.rmSync(editionFile, { force: true });
  console.log('Removed temporary edition.json — source stays general-purpose.');
}
