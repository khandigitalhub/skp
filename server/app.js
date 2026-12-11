import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { attachSession, csrfProtection, rateLimit, HttpError } from './security.js';
import { publicSettings, moduleEnabled } from './lib/http.js';
import { authRouter, addressRouter } from './api/auth.js';
import { onboardingRouter } from './api/onboarding.js';
import { catalogRouter } from './api/catalog.js';
import { shoppingRouter } from './api/shopping.js';
import { marketplaceRouter, trackingRouter } from './api/marketplace.js';
import { locationRouter, adminLocationRouter } from './api/locations.js';
import { adminRouter, adminSetupRouter } from './api/admin.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, '..', 'public');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  /* -------------------------------------------------------------- security */
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(), camera=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "style-src 'self' 'unsafe-inline'",
        "script-src 'self'",
        "font-src 'self' data:",
        "connect-src 'self'",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
    if (config.isProduction) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    next();
  });

  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(attachSession);
  app.use(csrfProtection);

  /* --------------------------------------------------------------- routing */
  /* Admin edits must be visible on the website immediately: no browser or
     proxy may serve a stale API response. */
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'skp',
      time: new Date().toISOString(),
      settings: publicSettings(),
      modules: {
        shopping: moduleEnabled('shopping'),
        service: moduleEnabled('service'),
        buy_sell: moduleEnabled('buy_sell'),
        cpa: moduleEnabled('cpa'),
        others: moduleEnabled('others'),
      },
    });
  });

  app.use('/api/auth', rateLimit('auth', { limit: 240, windowSeconds: 60 }), authRouter);
  app.use('/api/me', addressRouter());
  app.use('/api/onboarding', onboardingRouter);
  app.use('/api/locations', rateLimit('locations', { limit: 900, windowSeconds: 60 }), locationRouter);
  app.use('/api', catalogRouter);
  app.use('/api/shop', shoppingRouter);
  app.use('/api/mkt', marketplaceRouter);
  app.use('/t', trackingRouter());
  app.use('/api/admin', rateLimit('admin', { limit: 600, windowSeconds: 60 }), adminLocationRouter);
  app.use('/api/admin', rateLimit('admin', { limit: 600, windowSeconds: 60 }), adminRouter);
  app.use('/api/admin-setup', rateLimit('admin_setup', { limit: 20, windowSeconds: 300 }), adminSetupRouter);

  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found', path: req.originalUrl }));

  /* --------------------------------------------------------------- statics */
  app.get('/uploads/:name', (req, res, next) => {
    /* Uploaded files live on the container's temporary disk, which is cleared on
       every redeploy — that is what turned admin-uploaded images into broken
       pictures. The bytes are also stored in media_assets, so serve them from
       the database whenever the file itself is gone. */
    const url = `/uploads/${req.params.name}`;
    const row = get('SELECT mime_type, data FROM media_assets WHERE url=?', url);
    if (row && row.data) {
      res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(Buffer.from(row.data));
    }
    return next();
  });
  app.use(
    '/uploads',
    express.static(config.uploadDir, {
      maxAge: '7d',
      setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    })
  );
  app.use(
    express.static(publicDir, {
      maxAge: config.isProduction ? '1h' : 0,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );

  /* Admin console lives on its own path; the secret URL is the entry point but
     it is never the security boundary — every admin API checks session+role. */
  for (const adminPath of ['/shahin28', '/admin']) {
    app.get(adminPath, (req, res, next) => {
      const adminFile = path.join(publicDir, 'admin.html');
      if (!fs.existsSync(adminFile)) return next();
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(adminFile);
    });
  }

  // SPA fallback: every non-API GET renders the shell; the client router takes over.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    const indexFile = path.join(publicDir, 'index.html');
    if (!fs.existsSync(indexFile)) return res.status(503).send('SKP is starting up.');
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(indexFile);
  });

  /* ---------------------------------------------------------------- errors */
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.code, ...err.extra });
    }
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'payload_too_large' });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
    /* A database constraint (duplicate key, invalid enum, missing reference) is
       the caller's mistake, not a server fault: answer 400 with the real reason
       instead of an opaque server_error the panels could not explain. */
    if (typeof err?.code === 'string' && err.code.startsWith('SQLITE_CONSTRAINT')) {
      return res.status(400).json({
        error: 'constraint_failed',
        detail: String(err.message || '').slice(0, 200),
      });
    }
    console.error('[skp] unhandled', err);
    return res.status(500).json({ error: 'server_error' });
  });

  return app;
}
