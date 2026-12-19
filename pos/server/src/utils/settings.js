import { all, get, run } from '../db/database.js';
import { DEFAULT_SETTINGS } from '../config/constants.js';

export function getSettings() {
  const settings = { ...DEFAULT_SETTINGS };
  for (const row of all('SELECT key, value FROM settings')) {
    try { settings[row.key] = JSON.parse(row.value); } catch { settings[row.key] = row.value; }
  }
  return settings;
}

export function getSetting(key, fallback = undefined) {
  const row = get('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return fallback !== undefined ? fallback : DEFAULT_SETTINGS[key];
  try { return JSON.parse(row.value); } catch { return row.value; }
}

export function setSetting(key, value) {
  run(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    key, JSON.stringify(value), new Date().toISOString()
  );
}
