"""Rebuild every ML artifact: embeddings, FAISS index, idea map, synthetic data, models.

Usage:  .venv/bin/python train.py [--lsa]
"""
import sys

from app.engine import Engine

if __name__ == "__main__":
    Engine.build(prefer_embedder="lsa" if "--lsa" in sys.argv else "fastembed")
