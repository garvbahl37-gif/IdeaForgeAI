# IdeaForge ML service

FastAPI service on port 8000: embeddings, vector search, scoring and explanations. See `../docs/API_CONTRACT.md` for the API.

```bash
./run.sh                     # creates .venv with uv if needed, builds artifacts on first start, serves :8000
.venv/bin/python train.py    # full rebuild (add --lsa to force the offline embedder)
.venv/bin/python -m pytest -q tests
```

## Pipeline

| Step | Code | What it does |
|---|---|---|
| Corpus | `data/corpus.json` (built by `scripts/build_corpus.py`) | 214 records: 50 patents, 50 papers, 62 startups, 52 repos across 24 domains |
| Embed | `app/embedder.py` | BGE-small-en-v1.5 via fastembed (ONNX, 384-d). Falls back to TF-IDF + SVD if the model can't download |
| Index | `app/engine.py` | FAISS `IndexFlatIP` on L2-normalised vectors (cosine similarity) |
| Map | `app/engine.py` | t-SNE of the corpus embeddings into 2D; a query sits at the similarity-weighted average of its nearest neighbours |
| Features | `app/features.py` | 21 signals: closest-match similarity, crowding, source mix, recent activity, vocabulary novelty, specificity, complexity, regulatory exposure, problem clarity, monetisation, AI dependency, data availability, market size, category |
| Train | `app/synth.py`, `app/models.py` | ~3,200 synthetic ideas → real features → rubric labels → LightGBM (originality, market demand) and XGBoost (feasibility) |
| Explain | `app/models.py`, `app/explainer.py` | Native SHAP contributions (`pred_contrib` / `pred_contribs`); insights from Claude (if `ANTHROPIC_API_KEY`) or the rule-based template |

Similarities are **calibrated** against the corpus itself: 0 is a typical unrelated pair, 1 is as close as typical nearest neighbours, and anything above that is close to a copy. That keeps features stable across embedders. The `similarity` returned to clients is that calibrated value scaled to 0–1.

## About the labels

There is no ground truth for "originality" of an idea, so `rubric_labels()` in `app/synth.py` encodes an analyst's rubric. Some examples: distance from the closest existing work dominates originality. Hard technology and regulation compound against feasibility. Market demand rises with market size, recent activity and startup presence, has an inverted-U relationship with crowding, and drops when a near-identical incumbent exists. The GBMs learn this over features computed by the real pipeline, so every score is explainable with SHAP.

To use real outcomes, build a table of past ideas with labels (funding raised, adoption, reviewer scores), featurise them with `compute_features`, and pass those labels to `ScoringModels.train`.

## Notes

- macOS: faiss, xgboost and lightgbm each bundle an OpenMP runtime. `app/__init__.py` sets `KMP_DUPLICATE_LIB_OK` and `OMP_NUM_THREADS=1`, and the GBMs run single-threaded to avoid a deadlock.
- Artifacts rebuild automatically when `corpus.json` changes (the hash is stored in `artifacts/meta.json`).
