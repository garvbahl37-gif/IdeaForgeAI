# IdeaForge API

Express 5 on Node 22+. It handles auth (bcrypt + JWT), stores ideas and evaluations in PostgreSQL, and proxies the ML service. Endpoints and shapes: `../docs/API_CONTRACT.md`.

```bash
cp .env.example .env      # set JWT_SECRET
createdb ideaforge
npm install
npm run dev               # :4000, migrates the schema on start
npm test                  # needs a local `ideaforge_test` database; the ML service is stubbed
```

| Variable | Default | |
|---|---|---|
| `PORT` | 4000 | |
| `DATABASE_URL` | postgres://localhost:5432/ideaforge | |
| `JWT_SECRET` | dev-only value outside production | required in production |
| `ML_URL` | http://127.0.0.1:8000 | FastAPI service |
| `ML_TIMEOUT_MS` | 30000 | |
| `CORS_ORIGIN` | http://localhost:5173 | comma-separated |

Layout: `src/app.js` (app factory), `src/routes/{auth,ideas,public}.js`, `src/services/ml.js`, `src/db/schema.sql` (idempotent), `src/middleware/{auth,error}.js`.

Rate limits: 20 auth attempts per 15 minutes and 60 searches per minute, per IP. A user can only read or delete their own ideas; anyone else's return 404.
