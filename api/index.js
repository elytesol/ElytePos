import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { getDb } from './db.js';
import { startReminderJob, stopReminderJob } from './reminders.js';
import { sendError } from './utils.js';

import authRoutes from './routes/auth.js';
import planRoutes from './routes/plans.js';
import checkoutRoutes from './routes/checkout.js';
import clientRoutes from './routes/client.js';
import licenseRoutes from './routes/license.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');

/** Build and return the configured Express application. */
export function createApp() {
  // Ensure the database and seed data exist before serving requests.
  getDb();

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: false }));
  app.use(express.json({ limit: '1mb' }));

  // Serve the built SPA (if present) and its static assets.
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
  }

  // Downloadable desktop installers.
  const downloadsDir = path.resolve(__dirname, '..', 'public', 'downloads');
  if (fs.existsSync(downloadsDir)) {
    app.use('/downloads', express.static(downloadsDir, { fallthrough: true }));
  }

  // API routes.
  app.get('/api/health', (_req, res) => res.json({ success: true, name: 'ElytePOS Website', time: new Date().toISOString() }));

  app.use('/api', authRoutes);
  app.use('/api', planRoutes);
  app.use('/api', checkoutRoutes);
  app.use('/api', clientRoutes);
  app.use('/api', licenseRoutes);
  app.use('/api', adminRoutes);

  // Unknown API paths always return JSON, never the SPA shell.
  app.use('/api', (req, res) => sendError(res, 404, 'NOT_FOUND', 'Endpoint not found'));

  // SPA fallback for client-side routes.
  const indexHtml = path.join(distDir, 'index.html');
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && fs.existsSync(indexHtml)) {
      return res.sendFile(indexHtml);
    }
    next();
  });
  app.use((req, res) => sendError(res, 404, 'NOT_FOUND', 'Resource not found'));

  // Central error handler.
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    console.error('[api] error:', err && err.stack ? err.stack : err);
    if (res.headersSent) return next(err);
    const status = err.status || err.statusCode || 500;
    const code = err.code && typeof err.code === 'string' ? err.code : 'INTERNAL_ERROR';
    return sendError(res, status, code, err.message || 'Internal server error');
  });

  return app;
}

/** Start the HTTP server and the hourly reminder job; returns the server. */
export function startServer(port) {
  const app = createApp();
  const listenPort = port !== undefined && port !== null ? port : (process.env.PORT || 3000);
  const server = app.listen(listenPort, () => {
    console.log(`ElytePOS API listening on port ${server.address().port}`);
  });
  startReminderJob();
  return server;
}

/** Stop background work (useful in tests). */
export function stopServerResources() {
  stopReminderJob();
}

export default createApp;

// Auto-listen only when executed directly (not when imported by tests).
const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (invokedPath === import.meta.url) {
  startServer();
}
