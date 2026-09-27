-- Idempotent schema, applied on every start.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));

CREATE TABLE IF NOT EXISTS ideas (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title            text NOT NULL,
  description      text NOT NULL,
  category         text NOT NULL CHECK (category IN ('startup', 'research', 'product')),
  domain           text,
  innovation_score double precision NOT NULL,
  band             text NOT NULL,
  originality      double precision NOT NULL,
  feasibility      double precision NOT NULL,
  market_demand    double precision NOT NULL,
  evaluation       jsonb NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ideas_user_created_idx ON ideas (user_id, created_at DESC);
