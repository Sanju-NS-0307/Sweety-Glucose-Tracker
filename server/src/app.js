import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createAuthRouter } from './routes/auth.js';
import { createReadingsRouter, createReportsRouter } from './routes/readings.js';
import { requireAuth, requireSameOrigin } from './auth.js';
import { handleError, notFound } from './middleware/errors.js';

export function createApp({ store, jwtSecret, frontendOrigin, timeZone = 'UTC', secureCookies = false, todayProvider }) {
  if (!store) throw new Error('A data store is required.');
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) throw new Error('JWT_SECRET must contain at least 32 bytes.');
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: frontendOrigin, credentials: true }));
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_request, response, next) => {
    try {
      if (store.health) await store.health();
      response.json({ status: 'ok', database: 'connected' });
    } catch (error) { next(error); }
  });
  const sameOrigin = requireSameOrigin(frontendOrigin);
  const requireAuthMiddleware = requireAuth({ jwtSecret });
  app.use('/api/auth', sameOrigin, createAuthRouter({
    store, jwtSecret, secureCookies, requireAuth: requireAuthMiddleware,
  }));
  app.use('/api/readings', sameOrigin, requireAuthMiddleware, createReadingsRouter({ store, timeZone, todayProvider }));
  app.use('/api/reports', sameOrigin, requireAuthMiddleware, createReportsRouter({ store, timeZone, todayProvider }));
  app.use(notFound);
  app.use(handleError);
  return app;
}
