"""The IdeaForge pipeline: embed → search → featurise → score → explain."""
from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path

import faiss
import numpy as np

from .embedder import build_embedder, load_embedder
from .explainer import Explainer
from .features import CorpusStats, compute_features, corpus_stats
from .models import WEIGHTS, ScoringModels
from .synth import generate_ideas, rubric_labels

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "corpus.json"
ARTIFACTS = ROOT / "artifacts"
K_FEATURES = 25


def _doc_text(r: dict) -> str:
    return f"{r['title']}. {r['summary']} Tags: {', '.join(r['tags'])}."


def _corpus_hash(corpus) -> str:
    return hashlib.sha1(json.dumps(corpus, sort_keys=True).encode()).hexdigest()[:12]


def _layout(emb: np.ndarray) -> np.ndarray:
    from sklearn.manifold import TSNE

    xy = TSNE(n_components=2, perplexity=min(15, len(emb) // 4), metric="cosine", init="pca",
              random_state=42, max_iter=1500).fit_transform(emb)
    lo, hi = xy.min(axis=0), xy.max(axis=0)
    return 0.05 + 0.9 * (xy - lo) / np.clip(hi - lo, 1e-9, None)


class Engine:
    def __init__(self, corpus, embedder, embedder_kind, index, layout, stats, models, metrics):
        self.corpus = corpus
        self.embedder = embedder
        self.embedder_kind = embedder_kind
        self.index = index
        self.layout = layout
        self.stats: CorpusStats = stats
        self.models: ScoringModels = models
        self.metrics = metrics
        self.explainer = Explainer()

    # ------------------------------------------------------------ build --
    @classmethod
    def build(cls, prefer_embedder: str = "fastembed", n_synthetic: int = 3200, verbose: bool = True) -> "Engine":
        log = print if verbose else (lambda *a, **k: None)
        ARTIFACTS.mkdir(exist_ok=True)
        corpus = json.loads(DATA.read_text())
        texts = [_doc_text(r) for r in corpus]
        t0 = time.time()
        embedder, kind = build_embedder(texts, ARTIFACTS, prefer_embedder)
        emb = embedder.embed(texts)
        log(f"[build] embedded {len(corpus)} documents with {embedder.name} in {time.time() - t0:.1f}s")

        index = faiss.IndexFlatIP(emb.shape[1])
        index.add(emb)
        faiss.write_index(index, str(ARTIFACTS / "index.faiss"))
        stats = corpus_stats(emb, corpus)
        layout = _layout(emb)
        np.save(ARTIFACTS / "layout.npy", layout)
        (ARTIFACTS / "stats.json").write_text(json.dumps(stats.to_json()))
        log(f"[build] FAISS index + t-SNE layout ready (q50={stats.q50:.3f}, q_nn={stats.q_nn:.3f})")

        t0 = time.time()
        ideas = generate_ideas(corpus, n=n_synthetic)
        q = embedder.embed([t for t, _ in ideas])
        sims, idx = index.search(q, K_FEATURES)
        X = np.stack([
            compute_features(t, cat, cls._neighbors(corpus, stats, sims[i], idx[i]), stats)[0]
            for i, (t, cat) in enumerate(ideas)
        ])
        labels = rubric_labels(X)
        log(f"[build] featurised {len(ideas)} synthetic ideas in {time.time() - t0:.1f}s")

        models, metrics = ScoringModels.train(X, labels)
        models.save(ARTIFACTS)
        metrics["embedder"] = embedder.name
        metrics["n_synthetic"] = len(ideas)
        (ARTIFACTS / "metrics.json").write_text(json.dumps(metrics, indent=1))
        (ARTIFACTS / "meta.json").write_text(json.dumps({
            "embedder_kind": kind, "embedder": embedder.name, "corpus_hash": _corpus_hash(corpus),
            "built_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        }, indent=1))
        for t in ("originality", "feasibility", "market_demand"):
            log(f"[build] {t:14s} {metrics[t]['model']:45s} MAE {metrics[t]['mae']:5.2f}  R² {metrics[t]['r2']:.3f}")
        return cls(corpus, embedder, kind, index, layout, stats, models, metrics)

    @classmethod
    def load(cls) -> "Engine":
        corpus = json.loads(DATA.read_text())
        meta_path = ARTIFACTS / "meta.json"
        if not meta_path.exists() or json.loads(meta_path.read_text())["corpus_hash"] != _corpus_hash(corpus):
            print("[engine] artifacts missing or stale; building")
            return cls.build()
        meta = json.loads(meta_path.read_text())
        return cls(
            corpus,
            load_embedder(meta["embedder_kind"], ARTIFACTS),
            meta["embedder_kind"],
            faiss.read_index(str(ARTIFACTS / "index.faiss")),
            np.load(ARTIFACTS / "layout.npy"),
            CorpusStats.from_json(json.loads((ARTIFACTS / "stats.json").read_text())),
            ScoringModels.load(ARTIFACTS),
            json.loads((ARTIFACTS / "metrics.json").read_text()),
        )

    # ----------------------------------------------------------- search --
    @staticmethod
    def _neighbors(corpus, stats, sims, idx) -> list[dict]:
        cal = stats.calibrate(np.asarray(sims))
        return [{**corpus[j], "_cal": float(c), "_i": int(j)} for j, c in zip(idx, cal) if j >= 0]

    @staticmethod
    def display_similarity(cal: float) -> float:
        return round(float(np.clip(cal / 1.3, 0, 0.99)), 3)

    def _point(self, r: dict) -> dict:
        x, y = self.layout[r["_i"]] if "_i" in r else (0.5, 0.5)
        return {"id": r["id"], "title": r["title"], "source": r["source"], "year": r["year"],
                "domain": r["domain"], "x": round(float(x), 4), "y": round(float(y), 4)}

    def _neighbor_out(self, r: dict) -> dict:
        return {**self._point(r), "summary": r["summary"], "tags": r["tags"], "org": r["org"],
                "url": r["url"], "similarity": self.display_similarity(r["_cal"])}

    def _query_point(self, neighbors: list[dict]) -> dict:
        top = neighbors[:8]
        w = np.exp(np.array([nb["_cal"] for nb in top]) * 5.0)
        w /= w.sum()
        xy = np.array([self.layout[nb["_i"]] for nb in top])
        x, y = (w[:, None] * xy).sum(axis=0)
        return {"x": round(float(x), 4), "y": round(float(y), 4)}

    def corpus_map(self) -> list[dict]:
        return [self._point({**r, "_i": i}) for i, r in enumerate(self.corpus)]

    def search(self, text: str, k: int = 8) -> dict:
        q = self.embedder.embed([text])
        sims, idx = self.index.search(q, max(k, 8))
        neighbors = self._neighbors(self.corpus, self.stats, sims[0], idx[0])
        return {"query_point": self._query_point(neighbors),
                "neighbors": [self._neighbor_out(nb) for nb in neighbors[:k]]}

    # --------------------------------------------------------- evaluate --
    def evaluate(self, title: str, description: str, category: str, domain: str | None = None) -> dict:
        t0 = time.perf_counter()
        text = f"{title}. {description}"
        q = self.embedder.embed([text])
        sims, idx = self.index.search(q, K_FEATURES)
        neighbors = self._neighbors(self.corpus, self.stats, sims[0], idx[0])
        x, raw = compute_features(text, category, neighbors, self.stats, domain)
        result = self.models.score(x, raw)
        similar = [self._neighbor_out(nb) for nb in neighbors[:8]]
        breakdown = {s: 0 for s in ("patent", "paper", "startup", "repo")}
        for nb in neighbors:
            breakdown[nb["source"]] += 1
        idea = {"title": title, "description": description, "category": category, "domain": domain}
        insights, explainer_name = self.explainer.explain(idea, result, similar, raw)
        return {
            "innovation_score": result["innovation_score"],
            "band": result["band"],
            "scores": result["scores"],
            "query_point": self._query_point(neighbors),
            "similar": similar,
            "source_breakdown": breakdown,
            "insights": insights,
            "model_info": {
                "embedder": self.embedder.name,
                "vector_index": f"FAISS IndexFlatIP (cosine, {self.index.ntotal} vectors)",
                "explainer": explainer_name,
                "weights": WEIGHTS,
                "corpus_size": len(self.corpus),
                "latency_ms": round((time.perf_counter() - t0) * 1000),
            },
        }
