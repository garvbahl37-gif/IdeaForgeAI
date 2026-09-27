import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 1000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Wait 15 minutes and try again.' },
});

const email = z.string().trim().toLowerCase().email('Enter a valid email address.');
const signupSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80, 'Keep your name under 80 characters.'),
  email,
  password: z.string().min(8, 'Use at least 8 characters for your password.').max(200),
});
const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') });

const publicUser = ({ id, name, email, created_at }) => ({
  id, name, email, created_at: new Date(created_at).toISOString(),
});

router.post('/signup', authLimiter, async (req, res) => {
  const { name, email, password } = signupSchema.parse(req.body);
  const hash = await bcrypt.hash(password, 11);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at',
      [name, email, hash],
    );
    res.status(201).json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'An account with this email already exists.');
    throw err;
  }
});

router.post('/login', authLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const { rows } = await pool.query('SELECT * FROM users WHERE lower(email) = $1', [email]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Email or password is incorrect.');
  res.json({ token: signToken(user.id), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, email, created_at FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) throw new HttpError(401, 'Your account no longer exists. Sign up again.');
  res.json({ user: publicUser(rows[0]) });
});

export default router;
