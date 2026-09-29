# IdeaForge AI — build to-do

- [x] Service contract (docs/API_CONTRACT.md)
- [x] Design plan: palette, type, layout, principles
- [x] Corpus: 214 patents / papers / startups / repos (ml/data/corpus.json)
- [x] ML service: embeddings + FAISS index + 2D idea map
- [x] ML service: feature engineering + synthetic training set
- [x] ML service: XGBoost / LightGBM models + SHAP explanations
- [x] ML service: explainer (Claude when key set, template fallback) + FastAPI + tests
- [x] Node API: Postgres schema, JWT auth, ideas CRUD, ML proxy + tests
- [x] Frontend: Vite + React + Tailwind scaffold, tokens, fonts
- [x] Frontend: landing page with live idea map
- [x] Frontend: auth pages
- [x] Frontend: dashboard (past evaluations)
- [x] Frontend: new-evaluation composer + analysis progress
- [x] Frontend: report (score, SHAP, neighbours map, insights, BMC, print)
- [x] Root scripts: one command to run all three services
- [x] End-to-end run + screenshots + fixes
- [x] README

## Round 2
- [x] Groq API key wired in as the LLM explainer (ml/.env, gitignored)
- [x] Midterm report (.docx, 15–20 pages): screenshots, code snippets, diagrams, humanised prose
  - [x] Team on title page: Lucky Kumar Gupta (2023UCB2839), Aryan (2023UCB6021), Mehak (2023UCB6057)
  - [x] Guide: Prof. Arvind Kumar
  - [x] Screenshots (20) and figures (5)
  - [x] Content drafted
  - [x] Build .docx, AI-writing audit, render and check page count (19 body pages + 6 front matter)
- [x] Push to GitHub (garvbahl37-gif, sole contributor)
- [x] Report: remove GitHub URL; update deployment rows to Vercel
- [x] Deploy on Vercel (services: web, api, ml container; Neon Postgres) → https://ideaforge-ai-rouge.vercel.app
  - [x] GROQ_API_KEY set in Vercel (production + preview); Groq explanations live
- [x] Earlier Render deploy superseded by Vercel (Render services can be deleted)

## Round 3
- [x] Project presentation deck (15 slides, IdeaForge look, real screenshots and numbers; downloads as .pptx)
