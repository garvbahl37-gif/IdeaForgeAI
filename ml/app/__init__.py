"""IdeaForge ML package.

faiss, xgboost and lightgbm each bundle their own OpenMP runtime on macOS; two
runtimes in one process can deadlock. These guards must run before any of
them is imported.
"""
import os

os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
os.environ.setdefault("OMP_NUM_THREADS", "1")
