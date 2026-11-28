"""Train, compare, evaluate and save the exam-score and placement models.

Usage:  python scripts/train_models.py
Outputs (backend/models/):
  exam_score_model.joblib     fitted Pipeline(preprocess + regressor)
  placement_model.joblib      fitted Pipeline(preprocess + classifier)
  model_metadata.json         metrics, comparison tables, feature importance, reference values
  oof_exam_predictions.joblib out-of-fold predicted exam scores (for the risk overview)
"""

from __future__ import annotations

import json
import time

import _bootstrap  # noqa: F401
import joblib
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns
from sklearn.metrics import roc_curve

from app import config
from app.ml import figures
from app.ml.data import load_dataset
from app.ml.training import train_all


def save_model_figures(result: dict) -> None:
    figures.reset_group("model")
    p = result["plots"]
    meta = result["metadata"]

    fig, ax = plt.subplots(figsize=(6, 6))
    ax.scatter(p["y_test_reg"], p["reg_pred"], s=8, alpha=0.35, color="#3a6ff0")
    lo = min(p["y_test_reg"].min(), p["reg_pred"].min())
    ax.plot([lo, 100], [lo, 100], "--", color="#e5484d")
    ax.set(title="Actual vs predicted exam score (test set)", xlabel="Actual", ylabel="Predicted")
    figures.save(fig, "model_actual_vs_predicted", "Actual vs predicted", "Held-out test set; dashed line = perfect prediction.", "model")

    residuals = p["y_test_reg"] - p["reg_pred"]
    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    axes[0].scatter(p["reg_pred"], residuals, s=8, alpha=0.35, color="#3a6ff0")
    axes[0].axhline(0, color="#e5484d", ls="--")
    axes[0].set(title="Residuals vs predicted", xlabel="Predicted score", ylabel="Residual (actual − predicted)")
    sns.histplot(residuals, bins=40, color="#3a6ff0", ax=axes[1])
    axes[1].set(title="Residual distribution", xlabel="Residual")
    fig.tight_layout()
    figures.save(fig, "model_residuals", "Residual analysis", "Residual plot and distribution for the selected regression model.", "model")

    fig, ax = plt.subplots(figsize=(5, 4.2))
    sns.heatmap(p["cm"], annot=True, fmt="d", cmap="Blues", xticklabels=config.PLACEMENT_LABELS, yticklabels=config.PLACEMENT_LABELS, ax=ax)
    ax.set(title="Confusion matrix (test set)", xlabel="Predicted", ylabel="Actual")
    figures.save(fig, "model_confusion_matrix", "Confusion matrix", "Placement classifier on the held-out test set.", "model")

    fpr, tpr, _ = roc_curve(p["y_test_cls"], p["proba"])
    auc = meta["metrics"]["classification"]["test_metrics"]["roc_auc"]
    fig, ax = plt.subplots(figsize=(5.5, 5))
    ax.plot(fpr, tpr, color="#2557e0", lw=2, label=f"AUC = {auc:.3f}")
    ax.plot([0, 1], [0, 1], "--", color="#94a3b8")
    ax.set(title="ROC curve (test set)", xlabel="False positive rate", ylabel="True positive rate")
    ax.legend(loc="lower right")
    figures.save(fig, "model_roc_curve", "ROC curve", "Placement classifier ROC curve on the held-out test set.", "model")

    fig, axes = plt.subplots(1, 2, figsize=(12, 4))
    for ax, key, title in zip(axes, ["regression", "classification"], ["Exam score model", "Placement model"]):
        imp = meta["feature_importance"][key]
        items = sorted(imp["items"], key=lambda i: i["importance_mean"])
        ax.barh([i["feature"] for i in items], [i["importance_mean"] for i in items], xerr=[i["importance_std"] for i in items], color="#2557e0")
        ax.set(title=f"{title}: {imp['metric']}")
    fig.tight_layout()
    figures.save(fig, "model_permutation_importance", "Permutation importance", "Drop in test-set score when each feature is shuffled (mean ± std over 20 repeats).", "model")


def main() -> None:
    start = time.time()
    df = load_dataset()
    print(f"Loaded {len(df):,} rows from {config.DATA_PATH.name}")
    result = train_all(df)

    config.MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(result["exam_pipeline"], config.EXAM_MODEL_PATH)
    joblib.dump(result["placement_pipeline"], config.PLACEMENT_MODEL_PATH)
    joblib.dump(np.asarray(result["oof_predictions"], dtype=float), config.OOF_PREDICTIONS_PATH)
    config.METADATA_PATH.write_text(json.dumps(result["metadata"], indent=2), encoding="utf-8")
    print(f"Saved models and metadata to {config.MODELS_DIR}")

    save_model_figures(result)
    print(f"Done in {time.time() - start:.1f}s")


if __name__ == "__main__":
    main()
