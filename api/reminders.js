import 'dotenv/config';
import nodemailer from 'nodemailer';
import { getDb, findClientById, insertEvent } from './db.js';
import { normalizePhone, nowIso } from './utils.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && (process.env.SMTP_FROM || process.env.SMTP_USER));
}

function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
}

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

async function sendEmail(to, subject, text) {
  if (!emailConfigured()) {
    console.log(`[reminders] email skipped (SMTP not configured): ${subject}`);
    return false;
  }
  if (!to) return false;
  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html: `<p>${String(text).replace(/\n/g, '<br>')}</p>`,
    });
    return true;
  } catch (err) {
    console.error(`[reminders] email failed: ${err.message}`);
    return false;
  }
}

async function sendWhatsApp(phone, message) {
  if (!whatsappConfigured()) {
    console.log('[reminders] WhatsApp skipped (Meta Cloud API not configured)');
    return false;
  }
  const msisdn = normalizePhone(phone);
  if (!msisdn) return false;
  try {
    const res = await fetch(
      `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: msisdn,
          type: 'text',
          text: { body: message },
        }),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`[reminders] WhatsApp failed (HTTP ${res.status}): ${detail}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[reminders] WhatsApp failed: ${err.message}`);
    return false;
  }
}

function hasReminder(licenseId, type) {
  return Boolean(getDb().prepare('SELECT 1 FROM reminders WHERE license_id = ? AND type = ?')
    .get(licenseId, type));
}

function recordReminder(licenseId, type) {
  getDb().prepare('INSERT OR IGNORE INTO reminders (license_id, type, created_at) VALUES (?, ?, ?)')
    .run(licenseId, type, nowIso());
}

function daysUntil(license) {
  return Math.ceil((new Date(license.expires_at).getTime() - Date.now()) / DAY_MS);
}

/** Welcome message sent once when a licence is issued. */
export async function sendWelcome(client, license) {
  if (!client) return { sent: 0, failed: 0 };
  const subject = 'Your ElytePOS licence is ready';
  const text = [
    `Hello ${client.name || 'there'},`,
    '',
    'Thank you for choosing ElytePOS. Your subscription is active.',
    '',
    `Licence key: ${license.license_key}`,
    `Plan: ${license.plan_name || 'ElytePOS'}`,
    `Valid until: ${license.expires_at}`,
    '',
    'Keep this key handy — you will need it to activate the POS app.',
  ].join('\n');
  const emailSent = await sendEmail(client.email, subject, text);
  const waSent = await sendWhatsApp(client.phone, `Your ElytePOS licence is active. Key: ${license.license_key}. Valid until ${license.expires_at}.`);
  return { sent: Number(emailSent) + Number(waSent), failed: 0 };
}

/** 7 / 3 / 1 day expiry reminder, idempotent per licence and day-bucket. */
export async function sendReminder(license, days) {
  const type = `reminder_${days}`;
  if (hasReminder(license.id, type)) return { sent: 0, failed: 0, skipped: true };
  const client = license.client_id ? findClientById(license.client_id) : null;
  const subject = `ElytePOS licence expires in ${days} day${days === 1 ? '' : 's'}`;
  const text = [
    `Hello ${client ? client.name : 'there'},`,
    '',
    `Your ElytePOS licence (${license.license_key}) expires in ${days} day${days === 1 ? '' : 's'} on ${license.expires_at}.`,
    '',
    'Renew now to avoid interruption.',
  ].join('\n');
  const emailSent = await sendEmail(client ? client.email : null, subject, text);
  const waSent = await sendWhatsApp(client ? client.phone : null,
    `ElytePOS licence ${license.license_key} expires in ${days} day${days === 1 ? '' : 's'}. Renew to stay active.`);
  if (emailSent || waSent) recordReminder(license.id, type);
  return { sent: Number(emailSent) + Number(waSent), failed: 0 };
}

/** Suspension notice, idempotent per licence. */
export async function sendSuspension(license) {
  const type = 'suspension';
  if (hasReminder(license.id, type)) return { sent: 0, failed: 0, skipped: true };
  const client = license.client_id ? findClientById(license.client_id) : null;
  const subject = 'Your ElytePOS licence has been suspended';
  const text = [
    `Hello ${client ? client.name : 'there'},`,
    '',
    `Your ElytePOS licence (${license.license_key}) has been suspended.`,
    'Please renew or contact support to restore access.',
  ].join('\n');
  const emailSent = await sendEmail(client ? client.email : null, subject, text);
  const waSent = await sendWhatsApp(client ? client.phone : null,
    `Your ElytePOS licence ${license.license_key} has been suspended. Contact support to restore access.`);
  if (emailSent || waSent) recordReminder(license.id, type);
  return { sent: Number(emailSent) + Number(waSent), failed: 0 };
}

/**
 * Hourly maintenance: expire licences, send expiry reminders and suspension
 * notices. Safe to call repeatedly.
 */
export async function runReminderJob() {
  let sent = 0;
  let failed = 0;
  const database = getDb();
  const now = nowIso();

  const active = database.prepare("SELECT * FROM licenses WHERE status = 'active'").all();
  for (const license of active) {
    // A licence whose order never confirmed payment is overdue and suspended.
    const order = license.order_id
      ? database.prepare('SELECT status FROM orders WHERE id = ?').get(license.order_id)
      : null;
    if (order && order.status !== 'paid') {
      database.prepare("UPDATE licenses SET status = 'suspended' WHERE id = ?").run(license.id);
      insertEvent(license.id, 'suspended', 'Licence suspended: payment overdue or unconfirmed');
      try {
        const result = await sendSuspension(license);
        sent += result.sent;
        failed += result.failed;
      } catch (err) {
        failed += 1;
        console.error(`[reminders] suspension notice failed for licence ${license.id}: ${err.message}`);
      }
      continue;
    }
    const days = daysUntil(license);
    if (new Date(license.expires_at).getTime() <= Date.now()) {
      database.prepare("UPDATE licenses SET status = 'expired' WHERE id = ?").run(license.id);
      insertEvent(license.id, 'expired', 'Licence expired automatically');
      continue;
    }
    if ([7, 3, 1].includes(days)) {
      try {
        const result = await sendReminder(license, days);
        sent += result.sent;
        failed += result.failed;
      } catch (err) {
        failed += 1;
        console.error(`[reminders] reminder failed for licence ${license.id}: ${err.message}`);
      }
    }
  }

  const suspended = database.prepare("SELECT * FROM licenses WHERE status = 'suspended'").all();
  for (const license of suspended) {
    try {
      const result = await sendSuspension(license);
      sent += result.sent;
      failed += result.failed;
    } catch (err) {
      failed += 1;
      console.error(`[reminders] suspension notice failed for licence ${license.id}: ${err.message}`);
    }
  }

  return { sent, failed, message: `Reminder job complete at ${now}` };
}

let jobTimer = null;

/** Start the hourly reminder/suspension job (no-op if already started). */
export function startReminderJob() {
  if (jobTimer) return jobTimer;
  jobTimer = setInterval(() => {
    runReminderJob().catch((err) => console.error('[reminders] job error:', err.message));
  }, 60 * 60 * 1000);
  if (jobTimer.unref) jobTimer.unref();
  return jobTimer;
}

export function stopReminderJob() {
  if (jobTimer) {
    clearInterval(jobTimer);
    jobTimer = null;
  }
}
