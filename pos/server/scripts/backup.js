import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { ROOT } from '../src/db/database.js';

const dataDir = process.env.ELYTEPOS_DATA_DIR || path.join(ROOT, 'data');
const source = path.join(dataDir, 'elytepos.db');
const backupDir = process.env.ELYTEPOS_BACKUP_DIR || path.join(ROOT, 'backups');

if (!fs.existsSync(source)) {
  console.error(`Database not found: ${source}`);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });

const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(source);
db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
db.close();

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = path.join(backupDir, `elytepos-${stamp}.db`);
fs.copyFileSync(source, target);
console.log(`Backup created: ${target}`);

const keep = Number(process.env.ELYTEPOS_KEEP_BACKUPS || 14);
const backups = fs.readdirSync(backupDir)
  .filter(file => /^elytepos-.*\.db$/.test(file))
  .sort()
  .reverse();
for (const old of backups.slice(keep)) {
  fs.rmSync(path.join(backupDir, old), { force: true });
  console.log(`Removed old backup: ${old}`);
}
