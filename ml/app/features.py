"""Feature engineering: idea text + its semantic neighbourhood → a numeric vector.

Similarities are calibrated against the corpus itself so the features mean the
same thing regardless of embedder: 0 ≈ a typical unrelated pair, 1 ≈ as close as
a typical nearest neighbour inside the corpus, >1 ≈ closer than that (near-copy).
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from . import text as T

CURRENT_YEAR = 2026
CATEGORIES = ("startup", "research", "product")

# (machine name, human label) — the order is the model's column order.
FEATURES: list[tuple[str, str]] = [
    ("max_similarity", "Closest existing match"),
    ("mean_top5_similarity", "Crowding among the top 5 matches"),
    ("neighbourhood_density", "Close competitors in the neighbourhood"),
    ("startup_share", "Share of matches that are startups"),
    ("patent_share", "Share of matches that are patents"),
    ("paper_share", "Share of matches that are research papers"),
    ("repo_share", "Share of matches that are open-source repos"),
    ("recent_activity", "Recent activity in this space"),
    ("domain_crowding", "How crowded the domain is"),
    ("term_novelty", "Vocabulary not seen in existing work"),
    ("specificity", "How specific the description is"),
    ("technical_complexity", "Technical complexity signals"),
    ("regulatory_risk", "Regulatory exposure"),
    ("problem_clarity", "Clarity of the problem and user"),
    ("monetization_signal", "Monetisation thinking"),
    ("ai_dependency", "Reliance on AI components"),
    ("data_availability", "Available data and building blocks"),
    ("market_size_prior", "Size of the target market"),
    ("cat_startup", "Framed as a startup"),
    ("cat_research", "Framed as research"),
    ("cat_product", "Framed as a product"),
]
FEATURE_NAMES = [f for f, _ in FEATURES]
FEATURE_LABELS = dict(FEATURES)

# Relative size of addressable markets by domain (0..1), a hand-set prior.
MARKET_PRIOR = {
    "health": 0.95, "fintech": 0.95, "education": 0.85, "ai-ml": 0.9, "developer-tools": 0.75,
    "climate": 0.8, "energy": 0.8, "retail": 0.85, "logistics": 0.8, "hr-work": 0.75, "security": 0.8,
    "mobility": 0.75, "agriculture": 0.7, "media-creator": 0.7, "social-community": 0.65, "legal": 0.6,
    "iot-hardware": 0.65, "biotech": 0.7, "real-estate": 0.65, "travel": 0.6, "food": 0.65,
    "gaming": 0.7, "accessibility": 0.5, "govtech": 0.5,
}


@dataclass
class CorpusStats:
    q50: float        # median pairwise cosine similarity
    q_nn: float       # mean nearest-neighbour similarity
    vocab: set
    domain_counts: dict
    n: int

    def calibrate(self, sims: np.ndarray) -> np.ndarray:
        return np.clip((sims - self.q50) / max(self.q_nn - self.q50, 1e-6), 0.0, 1.6)

    def to_json(self):
        return {"q50": self.q50, "q_nn": self.q_nn, "vocab": sorted(self.vocab),
                "domain_counts": self.domain_counts, "n": self.n}

    @classmethod
    def from_json(cls, d):
        return cls(d["q50"], d["q_nn"], set(d["vocab"]), d["domain_counts"], d["n"])


def corpus_stats(embeddings: np.ndarray, corpus: list[dict]) -> CorpusStats:
    sims = embeddings @ embeddings.T
    n = len(corpus)
    iu = np.triu_indices(n, k=1)
    np.fill_diagonal(sims, -1)
    vocab = set()
    for r in corpus:
        vocab.update(T.content_tokens(f"{r['title']} {r['summary']} {' '.join(r['tags'])}"))
    domains: dict[str, int] = {}
    for r in corpus:
        domains[r["domain"]] = domains.get(r["domain"], 0) + 1
    return CorpusStats(
        q50=float(np.median(sims[iu])),
        q_nn=float(sims.max(axis=1).mean()),
        vocab=vocab,
        domain_counts=domains,
        n=n,
    )


def infer_domain(neighbors: list[dict], given: str | None) -> str:
    if given and given in MARKET_PRIOR:
        return given
    votes: dict[str, float] = {}
    for nb in neighbors[:6]:
        votes[nb["domain"]] = votes.get(nb["domain"], 0) + nb["_cal"]
    return max(votes, key=votes.get) if votes else "ai-ml"


def compute_features(text: str, category: str, neighbors: list[dict], stats: CorpusStats,
                     domain: str | None = None) -> tuple[np.ndarray, dict]:
    """neighbors: top-25 corpus records sorted by similarity, each with `_cal` (calibrated sim)."""
    cal = np.array([nb["_cal"] for nb in neighbors], dtype=float)
    top10 = neighbors[:10]
    w = np.array([nb["_cal"] for nb in top10]) + 1e-6

    def share(source):
        return float(sum(wi for wi, nb in zip(w, top10) if nb["source"] == source) / w.sum())

    recent = float(sum(wi for wi, nb in zip(w, top10) if nb["year"] >= CURRENT_YEAR - 6) / w.sum())
    dom = infer_domain(neighbors, domain)
    dom_count = stats.domain_counts.get(dom, 0)
    domain_crowding = min(1.0, dom_count / (stats.n / len(MARKET_PRIOR) * 2.0))

    toks = T.content_tokens(text)
    uniq = set(toks)
    novelty = (len([t for t in uniq if t not in stats.vocab]) / len(uniq)) if uniq else 0.0
    words = len(T.tokens(text))
    tech_terms = sum(1 for t in uniq if t in stats.vocab)
    specificity = min(1.0, 0.55 * min(1.0, math.log1p(words) / math.log(160)) + 0.45 * min(1.0, tech_terms / 25))

    complexity = min(1.0, T.phrase_hits(text, T.COMPLEXITY_TERMS) / 3.0)
    regulatory = min(1.0, T.phrase_hits(text, T.REGULATED_TERMS) / 2.5)
    problem = min(1.0, T.phrase_hits(text, T.PROBLEM_TERMS) / 5.0)
    money = min(1.0, T.phrase_hits(text, T.MONETIZATION_TERMS) / 2.0)
    ai = min(1.0, T.phrase_hits(text, T.AI_TERMS) / 3.0)
    repo_share_all = sum(1 for nb in neighbors if nb["source"] == "repo") / max(len(neighbors), 1)
    data = min(1.0, 0.6 * min(1.0, T.phrase_hits(text, T.DATA_TERMS) / 2.0) + 0.8 * repo_share_all)

    values = {
        "max_similarity": float(cal[0]) if len(cal) else 0.0,
        "mean_top5_similarity": float(cal[:5].mean()) if len(cal) else 0.0,
        "neighbourhood_density": float((cal > 0.75).sum()),
        "startup_share": share("startup"),
        "patent_share": share("patent"),
        "paper_share": share("paper"),
        "repo_share": share("repo"),
        "recent_activity": recent,
        "domain_crowding": domain_crowding,
        "term_novelty": novelty,
        "specificity": specificity,
        "technical_complexity": complexity,
        "regulatory_risk": regulatory,
        "problem_clarity": problem,
        "monetization_signal": money,
        "ai_dependency": ai,
        "data_availability": data,
        "market_size_prior": MARKET_PRIOR.get(dom, 0.6),
        "cat_startup": 1.0 if category == "startup" else 0.0,
        "cat_research": 1.0 if category == "research" else 0.0,
        "cat_product": 1.0 if category == "product" else 0.0,
    }
    vec = np.array([values[f] for f in FEATURE_NAMES], dtype=np.float32)
    return vec, {**values, "_domain": dom}
