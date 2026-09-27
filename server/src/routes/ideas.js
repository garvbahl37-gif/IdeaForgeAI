import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { ml } from '../services/ml.js';

const router = Router();
router.use(requireAuth);

const ideaSchema = z.object({
  title: z.string().trim().min(3, 'Give your idea a title of at least 3 characters.').max(120, 'Keep the title under 120 characters.'),
  description: z
    .string()
    .trim()
    .min(20, 'Describe your idea in at least 20 characters so it can be compared with existing work.')
    .max(4000, 'Keep the description under 4,000 characters.'),
  category: z.enum(['startup', 'research', 'product'], { message: 'Choose startup, research or product.' }),
  domain: z.string().trim().max(60).optional().nullable().transform((v) => v || null),
});
const uuid = z.string().uuid();

const SUMMARY_COLUMNS = `id, title, category, domain, created_at, innovation_score, band,
  originality, feasibility, market_demand, evaluation->'query_point' AS query_point`;

function summary(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    domain: row.domain,
    created_at: new Date(row.created_at).toISOString(),
    innovation_score: row.innovation_score,
    band: row.band,
    originality: row.originality,
    feasibility: row.feasibility,
    market_demand: row.market_demand,
    query_point: row.query_point ?? row.evaluation?.query_point ?? null,
  };
}

const record = (row) => ({ ...summary(row), description: row.description, evaluation: row.evaluation });

async function findOwned(id, userId) {
  if (!uuid.safeParse(id).success) return null;
  const { rows } = await pool.query('SELECT * FROM ideas WHERE id = $1 AND user_id = $2', [id, userId]);
  return rows[0] ?? null;
}

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${SUMMARY_COLUMNS} FROM ideas WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`,
    [req.userId],
  );
  res.json({ ideas: rows.map(summary) });
});

router.post('/', async (req, res) => {
  const idea = ideaSchema.parse(req.body);
  const evaluation = await ml.evaluate(idea);
  const s = evaluation.scores;
  const { rows } = await pool.query(
    `INSERT INTO ideas (user_id, title, description, category, domain, innovation_score, band,
       originality, feasibility, market_demand, evaluation)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [req.userId, idea.title, idea.description, idea.category, idea.domain, evaluation.innovation_score,
      evaluation.band, s.originality.value, s.feasibility.value, s.market_demand.value, evaluation],
  );
  res.status(201).json(record(rows[0]));
});

router.get('/:id', async (req, res) => {
  const row = await findOwned(req.params.id, req.userId);
  if (!row) throw new HttpError(404, "This evaluation doesn't exist or belongs to another account.");
  res.json(record(row));
});

router.delete('/:id', async (req, res) => {
  const row = await findOwned(req.params.id, req.userId);
  if (!row) throw new HttpError(404, "This evaluation doesn't exist or belongs to another account.");
  await pool.query('DELETE FROM ideas WHERE id = $1', [row.id]);
  res.status(204).end();
});

export default router;
