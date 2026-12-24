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
  }
  return GENERAL_EDITION;
}
