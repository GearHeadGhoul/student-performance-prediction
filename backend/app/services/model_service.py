"""Loads the persisted pipelines once and serves predictions, metrics and risk overview.

Models are never trained here. Run scripts/train_models.py to create the artifacts.
"""

from __future__ import annotations

import json
import logging

import joblib
import numpy as np
import pandas as pd

from app import config
from app.ml import explain

logger = logging.getLogger(__name__)


class ModelsNotTrainedError(RuntimeError):
    pass


class ModelService:
    def __init__(self) -> None:
        self.exam_model = None
        self.placement_model = None
        self.metadata: dict | None = None
        self.oof: np.ndarray | None = None
        self.thresholds = config.load_risk_thresholds()
        required = [config.EXAM_MODEL_PATH, config.PLACEMENT_MODEL_PATH, config.METADATA_PATH]
        if not all(p.exists() for p in required):
            logger.warning("Model artifacts not found; run scripts/train_models.py")
            return
        try:
            self.exam_model = joblib.load(config.EXAM_MODEL_PATH)
            self.placement_model = joblib.load(config.PLACEMENT_MODEL_PATH)
            self.metadata = json.loads(config.METADATA_PATH.read_text(encoding="utf-8"))
            if config.OOF_PREDICTIONS_PATH.exists():
                self.oof = joblib.load(config.OOF_PREDICTIONS_PATH)
        except Exception:  # corrupt or incompatible artifacts
            logger.exception("Failed to load model artifacts")
            self.exam_model = self.placement_model = self.metadata = None

    @property
    def loaded(self) -> bool:
        return self.metadata is not None

    def require(self) -> dict:
        if self.metadata is None:
            raise ModelsNotTrainedError("Models have not been trained yet. Run `python scripts/train_models.py` in the backend folder.")
        return self.metadata

    @property
    def metrics(self) -> dict:
        return self.require()["metrics"]

    @property
    def feature_importance(self) -> dict:
        return self.require()["feature_importance"]

    def _thresholds_dict(self) -> dict:
        return {"high_risk_below": self.thresholds.high_risk_below, "medium_risk_below": self.thresholds.medium_risk_below}

    def risk_overview(self) -> dict:
        self.require()
        if self.oof is None:
            raise ModelsNotTrainedError("Out-of-fold predictions are missing. Re-run `python scripts/train_models.py`.")
        counts = {"Low Risk": 0, "Medium Risk": 0, "High Risk": 0}
        for score in self.oof:
            counts[self.thresholds.categorize(float(score))] += 1
        return {
            "basis": f"Out-of-fold predicted exam score ({config.CV_FOLDS}-fold CV) for every record",
            "thresholds": self._thresholds_dict(),
            "counts": counts,
            "total": int(len(self.oof)),
        }

    def _frame(self, features: dict[str, float]) -> pd.DataFrame:
        return pd.DataFrame([features], columns=config.FEATURES)

    def predict_exam(self, features: dict[str, float]) -> dict:
        meta = self.require()
        predict = lambda X: float(self.exam_model.predict(X)[0])  # noqa: E731
        score = predict(self._frame(features))
        risk = self.thresholds.categorize(score)
        contributions = explain.feature_contributions(predict, features, meta["reference_values"])
        reg = meta["metrics"]["regression"]
        return {
            "predicted_exam_score": round(score, 2),
            "risk_category": risk,
            "risk_thresholds": self._thresholds_dict(),
            "model_name": reg["selected_model"],
            "model_test_mae": reg["test_metrics"]["mae"],
            "model_test_r2": reg["test_metrics"]["r2"],
            "contributions": contributions,
            "explanation": explain.exam_explanation(score, risk, contributions),
        }

    def predict_placement(self, features: dict[str, float]) -> dict:
        meta = self.require()
        threshold = float(meta.get("decision_threshold", 0.5))
        predict = lambda X: float(self.placement_model.predict_proba(X)[0, 1])  # noqa: E731
        p_placed = predict(self._frame(features))
        status = config.PLACED if p_placed >= threshold else config.NOT_PLACED
        contributions = explain.feature_contributions(predict, features, meta["reference_values"])
        cls = meta["metrics"]["classification"]
        return {
            "predicted_status": status,
            "probability_placed": round(p_placed, 4),
            "probability_not_placed": round(1 - p_placed, 4),
            "decision_threshold": threshold,
            "model_name": cls["selected_model"],
            "model_test_recall_not_placed": cls["test_metrics"]["recall_not_placed"],
            "contributions": contributions,
            "explanation": explain.placement_explanation(p_placed, status, contributions),
        }
