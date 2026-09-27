"""Gradient-boosted scoring models with native SHAP explanations.

originality   → LightGBM regressor
feasibility   → XGBoost regressor
market_demand → LightGBM regressor
"""
from __future__ import annotations

import json
from pathlib import Path

import lightgbm as lgb
import numpy as np
import xgboost as xgb

from .features import FEATURE_LABELS, FEATURE_NAMES

TARGETS = ("originality", "feasibility", "market_demand")
WEIGHTS = {"originality": 0.4, "feasibility": 0.3, "market_demand": 0.3}
LGB_PARAMS = dict(n_estimators=400, learning_rate=0.04, num_leaves=24, min_child_samples=15,
                  subsample=0.85, subsample_freq=1, colsample_bytree=0.85, random_state=42, verbose=-1, n_jobs=1)
XGB_PARAMS = dict(n_estimators=450, learning_rate=0.05, max_depth=5, subsample=0.85,
                  colsample_bytree=0.85, min_child_weight=3, random_state=42, n_jobs=1)


def band(v: float) -> str:
    return "low" if v < 40 else "moderate" if v < 60 else "strong" if v < 80 else "exceptional"


class ScoringModels:
    def __init__(self, models: dict, descriptions: dict):
        self.models = models
        self.descriptions = descriptions

    # ---- training -------------------------------------------------------
    @classmethod
    def train(cls, X: np.ndarray, labels: dict[str, np.ndarray]) -> tuple["ScoringModels", dict]:
        # scikit-learn is only needed for training, not for serving.
        from sklearn.metrics import mean_absolute_error, r2_score
        from sklearn.model_selection import train_test_split

        models, desc, metrics = {}, {}, {}
        for target in TARGETS:
            y = labels[target]
            Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=42)
            if target == "feasibility":
                m = xgb.XGBRegressor(**XGB_PARAMS)
                m.fit(Xtr, ytr)
                desc[target] = f"XGBoost regressor ({XGB_PARAMS['n_estimators']} trees, depth {XGB_PARAMS['max_depth']})"
            else:
                m = lgb.LGBMRegressor(**LGB_PARAMS)
                m.fit(Xtr, ytr)
                desc[target] = f"LightGBM regressor ({LGB_PARAMS['n_estimators']} trees, {LGB_PARAMS['num_leaves']} leaves)"
            pred = m.predict(Xte)
            metrics[target] = {"mae": round(float(mean_absolute_error(yte, pred)), 2),
                               "r2": round(float(r2_score(yte, pred)), 3),
                               "n_train": int(len(ytr)), "n_test": int(len(yte)), "model": desc[target]}
            # Refit on all data for serving.
            m.fit(X, y)
            models[target] = m
        return cls(models, desc), metrics

    # ---- persistence ----------------------------------------------------
    def save(self, directory: Path):
        self.models["feasibility"].save_model(str(directory / "feasibility.xgb.json"))
        self.models["originality"].booster_.save_model(str(directory / "originality.lgb.txt"))
        self.models["market_demand"].booster_.save_model(str(directory / "market_demand.lgb.txt"))
        (directory / "models.json").write_text(json.dumps(self.descriptions, indent=1))

    @classmethod
    def load(cls, directory: Path) -> "ScoringModels":
        # Raw Booster (not XGBRegressor) so serving doesn't need scikit-learn.
        models = {
            "feasibility": xgb.Booster(model_file=str(directory / "feasibility.xgb.json")),
            "originality": lgb.Booster(model_file=str(directory / "originality.lgb.txt")),
            "market_demand": lgb.Booster(model_file=str(directory / "market_demand.lgb.txt")),
        }
        return cls(models, json.loads((directory / "models.json").read_text()))

    # ---- inference ------------------------------------------------------
    def _contribs(self, target: str, x: np.ndarray) -> np.ndarray:
        m = self.models[target]
        row = x.reshape(1, -1)
        if target == "feasibility":
            booster = m if isinstance(m, xgb.Booster) else m.get_booster()
            return booster.predict(xgb.DMatrix(row), pred_contribs=True)[0]
        booster = m.booster_ if hasattr(m, "booster_") else m
        return np.asarray(booster.predict(row, pred_contrib=True, num_threads=1))[0]

    def score(self, x: np.ndarray, raw: dict) -> dict:
        out = {}
        for target in TARGETS:
            c = self._contribs(target, x)
            shap, base = c[:-1], float(c[-1])
            value = float(np.clip(base + shap.sum(), 0, 100))
            order = np.argsort(-np.abs(shap))[:8]
            out[target] = {
                "value": round(value, 1),
                "band": band(value),
                "model": self.descriptions[target],
                "base": round(base, 2),
                "contributions": [
                    {"feature": FEATURE_NAMES[i], "label": FEATURE_LABELS[FEATURE_NAMES[i]],
                     "value": round(float(raw[FEATURE_NAMES[i]]), 3), "impact": round(float(shap[i]), 2)}
                    for i in order
                ],
            }
        innovation = sum(out[t]["value"] * w for t, w in WEIGHTS.items())
        return {"scores": out, "innovation_score": round(innovation, 1), "band": band(innovation)}
