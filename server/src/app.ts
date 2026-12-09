import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { firebaseReady } from './lib/firebaseAdmin.js';
import { initProducts } from './store/productStore.js';
import meRouter from './routes/me.js';
import productsRouter from './routes/products.js';
import ordersRouter from './routes/orders.js';
import couponsRouter from './routes/coupons.js';
import settingsRouter from './routes/settings.js';
import messagesRouter from './routes/messages.js';
import seoRouter from './routes/seo.js';
import alertsRouter from './routes/alerts.js';
import reviewsRouter from './routes/reviews.js';

const app = express();
app.disable('x-powered-by');

// The storefront calls the API from its own origin, which needs no CORS. Only an
// explicitly configured origin (or the Vite dev server locally) is allowed cross-origin.
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? (process.env.VERCEL ? false : 'http://localhost:5173') }));
// Product saves can carry inline images; every other endpoint takes small JSON only.
app.use('/api/products', express.json({ limit: '6mb' }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', firestore: firebaseReady ? 'connected' : 'memory-mode' });
});

app.use('/api/me', meRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/stock-alerts', alertsRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api', seoRouter);
// Link-preview bots and /sitemap.xml are rewritten here by vercel.json with their original paths.
app.use(seoRouter);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// Central error handler: malformed or oversized JSON gets a 4xx, anything else a
// generic 500. Never send stack traces or internal messages to the client.
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const e = err as { type?: string; status?: number };
  if (e?.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request body isn’t valid JSON.' });
  if (e?.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
  // One structured line per failure; trace_id matches the id returned to the client
  // (and Vercel's own request id), so a customer's report can be found in the logs.
  const traceId = String(req.headers['x-vercel-id'] ?? '') || randomUUID();
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      service: 'levush-api',
      trace_id: traceId,
      method: req.method,
      path: req.path,
      error: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : String(err),
    })
  );
  if (res.headersSent) return;
  res.status(500).json({ error: 'Something went wrong. Please try again.', trace_id: traceId });
});

initProducts().catch((e) => console.warn('[products] seed skipped:', e?.message));

export default app;
