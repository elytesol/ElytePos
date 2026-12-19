import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { ROOT } from '../src/db/database.js';

const dataDir = process.env.ELYTEPOS_DATA_DIR || path.join(ROOT, 'data');
const files = ['elytepos.db', 'elytepos.db-wal', 'elytepos.db-shm'];

if (!process.argv.includes('--yes')) {
  console.error('This deletes all POS data and recreates the database from seed data.');
  console.error('Run with --yes to confirm: npm run db:reset -- --yes');
  process.exit(1);
}

for (const file of files) {
  const target = path.join(dataDir, file);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
    console.log(`Deleted ${target}`);
  }
}

const { initDatabase, closeDatabase } = await import('../src/db/database.js');
initDatabase({ dataDir });
closeDatabase();
console.log('Database reset complete.');
