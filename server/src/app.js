import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import ideaRoutes from './routes/ideas.js';
import publicRoutes from './routes/public.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));
  if (!config.isTest) app.use(morgan('dev'));

  app.use('/api', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/ideas', ideaRoutes);

  // In production the API also serves the built frontend, with an SPA fallback
  // so deep links like /app/ideas/:id survive a page refresh.
  const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => res.sendFile('index.html', { root: dist }));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
