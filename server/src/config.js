const env = process.env;

function required(name, fallback) {
  const value = env[name] ?? fallback;
  if (value === undefined) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export const config = {
  port: Number(env.PORT ?? 4000),
  databaseUrl: required('DATABASE_URL', 'postgres://localhost:5432/ideaforge'),
  jwtSecret: required('JWT_SECRET', env.NODE_ENV === 'production' ? undefined : 'dev-only-secret-change-me'),
  jwtExpiresIn: '7d',
  mlUrl: (env.ML_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, ''),
  mlTimeoutMs: Number(env.ML_TIMEOUT_MS ?? 30000),
  corsOrigin: (env.CORS_ORIGIN ?? 'http://localhost:5173').split(','),
  isTest: env.NODE_ENV === 'test',
};
