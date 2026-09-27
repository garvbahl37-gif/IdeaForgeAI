import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { dbHealthy } from '../db/pool.js';
import { ml } from '../services/ml.js';

const router = Router();
const MAP_TTL_MS = 10 * 60 * 1000;
let mapCache = { at: 0, data: null };

router.get('/health', async (_req, res) => {
  const [mlUp, dbUp] = await Promise.all([ml.health().then(() => true, () => false), dbHealthy()]);
  res.json({ status: mlUp && dbUp ? 'ok' : 'degraded', ml: mlUp ? 'up' : 'down', db: dbUp ? 'up' : 'down' });
});

router.get('/map', async (_req, res) => {
  if (!mapCache.data || Date.now() - mapCache.at > MAP_TTL_MS) {
    mapCache = { at: Date.now(), data: await ml.corpusMap() };
  }
  res.set('cache-control', 'public, max-age=600').json(mapCache.data);
});

const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.isTest ? 1000 : 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many searches in a minute. Pause briefly and try again.' },
});
const searchSchema = z.object({
  text: z.string().trim().min(20, 'Type at least 20 characters to search.').max(4000),
  k: z.number().int().min(1).max(25).optional(),
});

router.post('/search', searchLimiter, async (req, res) => {
  const { text, k } = searchSchema.parse(req.body);
  res.json(await ml.search(text, k ?? 8));
});

export function resetMapCache() {
  mapCache = { at: 0, data: null };
}

export default router;
