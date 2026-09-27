# IdeaForge AI

An innovation validation platform. Describe a startup, research or product idea in plain language, and IdeaForge:

1. **Reads it**: converts it into a 384-dimension embedding (BGE-small sentence model, ONNX via fastembed).
2. **Compares it**: runs a semantic search over 214 patents, research papers, startups and open-source repositories with a FAISS vector index.
3. **Scores it**: three custom-trained gradient-boosted models (LightGBM for originality and market demand, XGBoost for feasibility) score 21 measurable signals. The Innovation Score is a weighted blend (40 / 30 / 30).
4. **Explains it**: native SHAP values show which signals raised or lowered each score. The report adds similar existing solutions, missing features, target users, build complexity, a suggested tech stack, revenue models, a Business Model Canvas and ordered next steps.

No language model ever sets a score. When `ANTHROPIC_API_KEY` is set, Claude writes the explanation from the model outputs. Without a key, a rule-based explainer produces the same report structure.

```
frontend/  React 19 + Vite + Tailwind CSS 4        :5173
server/    Node.js + Express 5 + PostgreSQL + JWT   :4000   auth, ideas, proxy to ML
ml/        FastAPI + FAISS + LightGBM + XGBoost     :8000   embeddings, search, scoring, explanations
docs/API_CONTRACT.md   request/response shapes shared by all three
```

## Run it

Requirements: Node 22+, PostgreSQL running locally, [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 for the ML service).

```bash
npm install          # root tooling (concurrently)
npm run setup        # installs server + frontend deps, creates the ideaforge DB, builds the ML artifacts
cp server/.env.example server/.env   # then set JWT_SECRET
npm run dev          # starts ml, api and web together
```

Open http://localhost:5173.

- `npm test` runs the API tests (Node test runner against a real `ideaforge_test` database with a stubbed ML service) and the ML tests (pytest).
- `npm run build` builds the frontend for production.
- The first ML build downloads the embedding model (~65 MB) into `ml/artifacts/models/`. Offline, it falls back to TF-IDF + SVD embeddings automatically.

### Optional: Claude explanations

```bash
export ANTHROPIC_API_KEY=...          # before `npm run dev`
export IDEAFORGE_CLAUDE_MODEL=claude-opus-5   # default
```

Claude writes the insights section through structured outputs validated against the same schema. On any failure the rule-based explainer takes over, so the report never breaks.

## What's in the frontend

- **Landing page**: a live idea map. As you type, your idea lands among the 214 existing innovations (a t-SNE layout of their embeddings) and its closest matches light up. On first visit, an example idea types itself in. Below that: how scoring works, and a real sample report.
- **New evaluation**: a composer with a live preview map and a checklist that nudges you to state who it's for, the problem, how it works and how it makes money.
- **Report**: Innovation Score on a temper-colour scale, sub-scores with expandable SHAP waterfalls, the idea's neighbourhood zoomed on the map, similar work with links, strengths and risks, missing features, target users, build plan and tech stack, revenue models, a nine-block Business Model Canvas and next steps. "Save as PDF" uses a print stylesheet.
- **Dashboard**: every evaluation, sortable, with your ideas plotted together on the map.

Design notes: the palette comes from steel temper colours (straw, bronze, purple, peacock blue), and those colours only ever encode score strength. Marker shape encodes the source type on the map (square for patents, circle for papers, triangle for startups, diamond for repos). Type is Big Shoulders Display for headlines and numbers, Hanken Grotesk for text. The pages respect reduced motion, work at phone width and have visible keyboard focus.

## Be honest about the models

The scoring models are trained on **synthetic, rubric-labelled data**. There is no public dataset of "how original / feasible / wanted was this idea". `ml/app/synth.py` generates about 3,200 idea variants from the corpus, computes their real features through the pipeline, and labels them with a documented expert rubric. The models learn a smooth, explainable approximation of that rubric. Hold-out metrics are in `ml/artifacts/metrics.json`: originality R² 0.975, feasibility 0.865, market demand 0.840. To train on real outcomes (funding, adoption, reviewer scores), replace `rubric_labels` and rerun `ml/train.py`. See [ml/README.md](ml/README.md).

The corpus (`ml/data/corpus.json`) mixes real, well-known startups, papers and repositories (with links) and illustrative patent-style records (no real patent numbers, no links).

## Roadmap

From the original pitch: live market trend analysis, funding prediction, investor matching, patent filing assistance, automated pitch deck generation, and collaborative AI agents acting as business advisor, technical architect and market analyst.
