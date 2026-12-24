import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EDITION_FILE = path.join(__dirname, 'edition.json');

export const GENERAL_EDITION = {
  edition: 'general',
  businessName: 'ElytePOS Bar',
  businessType: 'wines-spirits',
  singleAdminOnly: false,
  adminUsername: 'admin',
  adminPassword: 'admin123'
};

export function getEdition() {
  try {
    if (fs.existsSync(EDITION_FILE)) {
      return { ...GENERAL_EDITION, ...JSON.parse(fs.readFileSync(EDITION_FILE, 'utf8')) };
    }
  } catch { /* ignore invalid file */ }
  if (process.env.ELYTEPOS_EDITION === 'bee-honey') {
    return {
      edition: 'bee-honey',
      businessName: 'Bee Honey',
      businessType: 'bee-honey',
      singleAdminOnly: true,
      adminUsername: 'admin',
      adminPassword: 'BeeHoney2026'
    };
  }
  return GENERAL_EDITION;
}
