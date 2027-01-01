import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDatabase, ROOT } from './db/database.js';
import { AppError } from './utils/http.js';
import { requireLicense, startLicenseMonitor, getLicenseState, checkLicense } from './license.js';

import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import categoryRoutes from './routes/categories.js';
import supplierRoutes from './routes/suppliers.js';
import customerRoutes from './routes/customers.js';
import stockRoutes from './routes/stock.js';
import saleRoutes, { handleMpesaCallback } from './routes/sales.js';
import reportRoutes from './routes/reports.js';
import userRoutes from './routes/users.js';
import roleRoutes from './routes/roles.js';
import settingsRoutes from './routes/settings.js';
import branchesRoutes from './routes/branches.js';
import auditRoutes from './routes/audit.js';
import shiftsRoutes from './routes/shifts.js';
import expensesRoutes from './routes/expenses.js';
import storeRoutes, { adminRouter as storeAdminRoutes } from './routes/store.js';
import productImageRoutes from './routes/product-images.js';
import { getEdition } from './config/edition.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  initDatabase();

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
  // Same-origin only: the desktop app and web client call /api on the same host.
  app.use(cors({ origin: false }));
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, name: 'ElytePOS', version: '1.0.0', time: new Date().toISOString() });
  });

  app.get('/api/license/status', (_req, res) => res.json({ success: true, data: getLicenseState() }));
  app.post('/api/license/refresh', async (_req, res, next) => {
    try { res.json({ success: true, data: await checkLicense() }); } catch (error) { next(error); }
  });

  app.use('/api', (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
    if (req.path.startsWith('/license/') || req.path === '/auth/login') return next();
    return requireLicense(req, res, next);
  });

  // Public Daraja STK callback — must be exempt from both auth and licence lockout.
  app.post('/api/mpesa/callback', handleMpesaCallback);

  app.use('/api/auth', authRoutes);
  app.use('/api/products/images', productImageRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/stock', stockRoutes);
  app.use('/api/sales', saleRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/branches', branchesRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/shifts', shiftsRoutes);
  app.use('/api/expenses', expensesRoutes);
  app.use('/api/store', storeRoutes);
  app.use('/api/store/admin', storeAdminRoutes);

  app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'Endpoint not found' }));

  // Uploaded logos and product images
  app.use('/uploads', express.static(path.join(ROOT, 'data', 'uploads'), { maxAge: '1h' }));

  // Customer-facing storefront (reads live POS inventory)
  const storeDist = path.join(ROOT, 'client', 'store', 'dist');
  if (fs.existsSync(path.join(storeDist, 'index.html'))) {
    app.use('/store', express.static(storeDist, { index: false }));
    app.get(['/store', '/store/{*splat}'], (_req, res) => res.sendFile(path.join(storeDist, 'index.html')));
  }

  const dist = path.join(ROOT, 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false, maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.type('html').send('<h1>ElytePOS API</h1><p>Frontend build not found. Run <code>npm run build</code>.</p>');
    });
  }

  app.use((error, _req, res, _next) => {
    if (error instanceof AppError) {
      return res.status(error.status).json({ success: false, message: error.message, code: error.code });
    }
    if (error?.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, message: 'Invalid JSON payload', code: 'INVALID_JSON' });
    }
    if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ success: false, message: 'A record with these details already exists', code: 'DUPLICATE' });
    }
    console.error('[ElytePOS] Unhandled error:', error);
    res.status(500).json({ success: false, message: 'An unexpected error occurred', code: 'INTERNAL' });
  });

  return app;
}

export function startServer({ port, host } = {}) {
  const app = createApp();
  startLicenseMonitor();
  const listenPort = Number(port !== undefined && port !== null ? port : (process.env.PORT || 3001));
  const listenHost = host || process.env.HOST || '0.0.0.0';
  return new Promise(resolve => {
    const server = app.listen(listenPort, listenHost, () => {
      const address = server.address();
      const actualPort = typeof address === 'object' && address ? address.port : listenPort;
      console.log(`[ElytePOS] Server listening at http://${listenHost}:${actualPort}`);
      resolve({ server, port: actualPort, app });
    });
  });
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  startServer().catch(error => {
    console.error('[ElytePOS] Failed to start server:', error);
    process.exit(1);
  });
}
