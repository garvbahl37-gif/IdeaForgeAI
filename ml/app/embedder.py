"""Sentence embeddings: BGE-small via fastembed (ONNX), with an LSA fallback.

The fallback keeps the platform working offline: TF-IDF over word 1-2 grams,
reduced with truncated SVD. Whichever embedder builds the index must also embed
queries, so the choice is persisted in artifacts/meta.json.
"""
from __future__ import annotations

import os
import pickle
from pathlib import Path

import numpy as np

FASTEMBED_MODEL = "BAAI/bge-small-en-v1.5"


def _normalise(v: np.ndarray) -> np.ndarray:
    v = np.asarray(v, dtype=np.float32)
    norms = np.linalg.norm(v, axis=1, keepdims=True)
    return v / np.clip(norms, 1e-9, None)


class Embedder:
    name: str

    def embed(self, texts: list[str]) -> np.ndarray:  # pragma: no cover - interface
        raise NotImplementedError


def _model_cache(cache_dir: Path) -> Path:
    """Use ml/artifacts/models when writable; fall back to /tmp on read-only hosts (e.g. Vercel)."""
    try:
        cache_dir.mkdir(parents=True, exist_ok=True)
        if os.access(cache_dir, os.W_OK):
            return cache_dir
    except OSError:
        pass
    tmp = Path(os.environ.get("TMPDIR", "/tmp")) / "ideaforge-models"
    tmp.mkdir(parents=True, exist_ok=True)
    return tmp


class FastEmbedder(Embedder):
    def __init__(self, cache_dir: Path):
        from fastembed import TextEmbedding

        self.model = TextEmbedding(FASTEMBED_MODEL, cache_dir=str(_model_cache(cache_dir)))
        self.name = f"{FASTEMBED_MODEL} (fastembed ONNX, 384-d)"

    def embed(self, texts):
        return _normalise(np.array(list(self.model.embed(texts, batch_size=64))))


class LSAEmbedder(Embedder):
    def __init__(self, vectorizer=None, svd=None):
        self.vectorizer, self.svd = vectorizer, svd
        dims = svd.n_components if svd is not None else 0
        self.name = f"TF-IDF + truncated SVD (LSA, {dims}-d)"

    @classmethod
    def fit(cls, texts: list[str], dims: int = 128) -> "LSAEmbedder":
        from sklearn.decomposition import TruncatedSVD
        from sklearn.feature_extraction.text import TfidfVectorizer

        vec = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1, stop_words="english")
        x = vec.fit_transform(texts)
        svd = TruncatedSVD(n_components=min(dims, x.shape[1] - 1, len(texts) - 1), random_state=42).fit(x)
        return cls(vec, svd)

    def embed(self, texts):
        return _normalise(self.svd.transform(self.vectorizer.transform(texts)))

    def save(self, path: Path):
        path.write_bytes(pickle.dumps((self.vectorizer, self.svd)))

    @classmethod
    def load(cls, path: Path) -> "LSAEmbedder":
        # Only ever loads the file this service wrote itself in ml/artifacts; never user input.
        vec, svd = pickle.loads(path.read_bytes())
        return cls(vec, svd)


def build_embedder(corpus_texts: list[str], artifacts: Path, prefer: str = "fastembed") -> tuple[Embedder, str]:
    """Return (embedder, kind). Tries fastembed first, falls back to LSA."""
    if prefer == "fastembed":
        try:
            emb = FastEmbedder(artifacts / "models")
            emb.embed(["warm up"])
            return emb, "fastembed"
        except Exception as exc:  # network or runtime failure → offline fallback
            print(f"[embedder] fastembed unavailable ({exc.__class__.__name__}: {exc}); using LSA fallback")
    emb = LSAEmbedder.fit(corpus_texts)
    emb.save(artifacts / "lsa.pkl")
    return emb, "lsa"


def load_embedder(kind: str, artifacts: Path) -> Embedder:
    if kind == "fastembed":
        return FastEmbedder(artifacts / "models")
    return LSAEmbedder.load(artifacts / "lsa.pkl")
