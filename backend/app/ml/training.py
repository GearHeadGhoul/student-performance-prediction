"""Model training, cross-validated comparison, selection and held-out evaluation.

Workflow (both tasks share one stratified 80/20 split, so the same students are held out):
  1. Split once. The test set is not touched again until the final evaluation.
  2. Compare candidate pipelines with (stratified) 5-fold CV on the training set only.
  3. Select a model with a one-standard-error rule that prefers simpler models.
  4. Refit the selected pipeline on the full training set, evaluate once on the test set.
  5. Compute permutation importance on the test set and save artifacts with joblib.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import GradientBoostingRegressor, HistGradientBoostingClassifier, RandomForestClassifier, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression, LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    make_scorer,
    mean_absolute_error,
    mean_squared_error,
    precision_recall_fscore_support,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import KFold, StratifiedKFold, cross_val_predict, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

from app import config
from app.ml.data import encode_placement
from app.ml.estimators import ClippedRegressor

RS = config.RANDOM_STATE


@dataclass
class Candidate:
    name: str
    estimator: Any
    scale: bool  # linear models need standardised inputs; trees do not
    complexity: int  # lower = simpler / more interpretable; used to break near-ties


def build_pipeline(estimator: Any, scale: bool) -> Pipeline:
    preprocess = ColumnTransformer(
        [("numeric", StandardScaler() if scale else "passthrough", config.FEATURES)],
        remainder="drop",
        verbose_feature_names_out=False,
    )
    return Pipeline([("preprocess", preprocess), ("model", estimator)])


def regression_candidates() -> list[Candidate]:
    clip = lambda est: ClippedRegressor(est, 0.0, 100.0)  # noqa: E731
    return [
        Candidate("Baseline (mean)", clip(DummyRegressor(strategy="mean")), False, 0),
        Candidate("Linear Regression", clip(LinearRegression()), True, 1),
        Candidate("Ridge Regression", clip(Ridge(alpha=1.0)), True, 1),
        Candidate("Decision Tree", clip(DecisionTreeRegressor(max_depth=6, min_samples_leaf=20, random_state=RS)), False, 2),
        Candidate("Random Forest", clip(RandomForestRegressor(n_estimators=300, min_samples_leaf=5, n_jobs=-1, random_state=RS)), False, 4),
        Candidate("Gradient Boosting", clip(GradientBoostingRegressor(n_estimators=300, learning_rate=0.05, max_depth=3, subsample=0.8, random_state=RS)), False, 3),
    ]


def classification_candidates() -> list[Candidate]:
    # class_weight="balanced" counteracts the ~84/16 imbalance so the minority
    # (Not Placed) class is not ignored.
    return [
        Candidate("Baseline (majority class)", DummyClassifier(strategy="most_frequent"), False, 0),
        Candidate("Logistic Regression", LogisticRegression(max_iter=2000, class_weight="balanced"), True, 1),
        Candidate("Decision Tree", DecisionTreeClassifier(max_depth=6, min_samples_leaf=20, class_weight="balanced", random_state=RS), False, 2),
        Candidate("Random Forest", RandomForestClassifier(n_estimators=300, min_samples_leaf=5, class_weight="balanced_subsample", n_jobs=-1, random_state=RS), False, 4),
        Candidate("Gradient Boosting", HistGradientBoostingClassifier(learning_rate=0.05, max_iter=300, max_depth=4, class_weight="balanced", random_state=RS), False, 3),
    ]


def _r(v: float, d: int = 4) -> float:
    return float(round(float(v), d))


def select_with_one_se(rows: list[dict], score_key: str, std_key: str, higher_is_better: bool, complexity: dict[str, int]) -> tuple[str, str]:
    """Pick the simplest model whose CV score is within one standard error of the best."""
    eligible = [r for r in rows if not r["model"].startswith("Baseline")]
    sign = 1 if higher_is_better else -1
    best = max(eligible, key=lambda r: sign * r[score_key])
    se = best[std_key] / np.sqrt(config.CV_FOLDS)
    threshold = best[score_key] - sign * se
    within = [r for r in eligible if sign * r[score_key] >= sign * threshold]
    chosen = min(within, key=lambda r: (complexity[r["model"]], -sign * r[score_key]))
    metric = {"cv_rmse_mean": "RMSE", "cv_balanced_accuracy_mean": "balanced accuracy"}.get(score_key, score_key)
    if chosen["model"] == best["model"]:
        why = f"{chosen['model']} achieved the best mean cross-validated {metric} ({best[score_key]:.4f}); no simpler model was within one standard error."
    else:
        why = (
            f"{best['model']} had the best mean cross-validated {metric} ({best[score_key]:.4f}), but {chosen['model']} "
            f"({chosen[score_key]:.4f}) is within one standard error ({se:.4f}) and is simpler and easier to interpret, so it was selected."
        )
    return chosen["model"], why


# --------------------------------------------------------------------------- regression


def regression_scores(y_true, y_pred) -> dict:
    return {"mae": _r(mean_absolute_error(y_true, y_pred)), "rmse": _r(np.sqrt(mean_squared_error(y_true, y_pred))), "r2": _r(r2_score(y_true, y_pred))}


def compare_regression(X_train, y_train) -> list[dict]:
    cv = KFold(n_splits=config.CV_FOLDS, shuffle=True, random_state=RS)
    scoring = {"mae": "neg_mean_absolute_error", "rmse": "neg_root_mean_squared_error", "r2": "r2"}
    rows = []
    for cand in regression_candidates():
        res = cross_validate(build_pipeline(cand.estimator, cand.scale), X_train, y_train, cv=cv, scoring=scoring, n_jobs=1)
        rows.append({
            "model": cand.name,
            "cv_mae_mean": _r(-res["test_mae"].mean()),
            "cv_mae_std": _r(res["test_mae"].std()),
            "cv_rmse_mean": _r(-res["test_rmse"].mean()),
            "cv_rmse_std": _r(res["test_rmse"].std()),
            "cv_r2_mean": _r(res["test_r2"].mean()),
            "cv_r2_std": _r(res["test_r2"].std()),
            "fit_time_mean": _r(res["fit_time"].mean()),
        })
        print(f"  [regression] {cand.name:<22} CV RMSE {rows[-1]['cv_rmse_mean']:.3f} ± {rows[-1]['cv_rmse_std']:.3f}  R² {rows[-1]['cv_r2_mean']:.3f}")
    return rows


# ----------------------------------------------------------------------- classification


def classification_scores(y_true, y_pred, y_proba) -> dict:
    return {
        "accuracy": _r(accuracy_score(y_true, y_pred)),
        "balanced_accuracy": _r(balanced_accuracy_score(y_true, y_pred)),
        "precision": _r(precision_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "recall": _r(recall_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "f1": _r(f1_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "roc_auc": _r(roc_auc_score(y_true, y_proba)),
        "recall_not_placed": _r(recall_score(y_true, y_pred, pos_label=0, zero_division=0)),
        "precision_not_placed": _r(precision_score(y_true, y_pred, pos_label=0, zero_division=0)),
    }


def compare_classification(X_train, y_train) -> list[dict]:
    cv = StratifiedKFold(n_splits=config.CV_FOLDS, shuffle=True, random_state=RS)
    scoring = {
        "accuracy": "accuracy",
        "balanced_accuracy": "balanced_accuracy",
        "precision": "precision",
        "recall": "recall",
        "f1": "f1",
        "roc_auc": "roc_auc",
        "recall_not_placed": make_scorer(recall_score, pos_label=0, zero_division=0),
    }
    rows = []
    for cand in classification_candidates():
        res = cross_validate(build_pipeline(cand.estimator, cand.scale), X_train, y_train, cv=cv, scoring=scoring, n_jobs=1)
        rows.append({
            "model": cand.name,
            "cv_accuracy_mean": _r(res["test_accuracy"].mean()),
            "cv_accuracy_std": _r(res["test_accuracy"].std()),
            "cv_balanced_accuracy_mean": _r(res["test_balanced_accuracy"].mean()),
            "cv_balanced_accuracy_std": _r(res["test_balanced_accuracy"].std()),
            "cv_precision_mean": _r(res["test_precision"].mean()),
            "cv_recall_mean": _r(res["test_recall"].mean()),
            "cv_f1_mean": _r(res["test_f1"].mean()),
            "cv_roc_auc_mean": _r(res["test_roc_auc"].mean()),
            "cv_roc_auc_std": _r(res["test_roc_auc"].std()),
            "cv_recall_not_placed_mean": _r(res["test_recall_not_placed"].mean()),
            "fit_time_mean": _r(res["fit_time"].mean()),
        })
        r = rows[-1]
        print(f"  [classification] {cand.name:<26} bal.acc {r['cv_balanced_accuracy_mean']:.3f}  AUC {r['cv_roc_auc_mean']:.3f}  recall(NotPlaced) {r['cv_recall_not_placed_mean']:.3f}")
    return rows


# ------------------------------------------------------------------------------ helpers


def permutation_importance_set(pipeline: Pipeline, X_test, y_test, scoring: str, model_name: str, metric_label: str) -> dict:
    result = permutation_importance(pipeline, X_test, y_test, scoring=scoring, n_repeats=20, random_state=RS, n_jobs=1)
    items = [
        {"feature": f, "importance_mean": _r(m), "importance_std": _r(s)}
        for f, m, s in zip(config.FEATURES, result.importances_mean, result.importances_std)
    ]
    return {"model": model_name, "method": "Permutation importance", "metric": metric_label, "items": sorted(items, key=lambda i: -i["importance_mean"]), "model_based": model_based_importance(pipeline)}


def model_based_importance(pipeline: Pipeline) -> dict | None:
    est = pipeline.named_steps["model"]
    est = getattr(est, "estimator_", est)
    if hasattr(est, "coef_"):
        coefs = np.ravel(est.coef_)
        return {"kind": "Standardised coefficient", "items": [{"feature": f, "value": _r(c)} for f, c in zip(config.FEATURES, coefs)]}
    if hasattr(est, "feature_importances_"):
        return {"kind": "Impurity-based importance", "items": [{"feature": f, "value": _r(v)} for f, v in zip(config.FEATURES, est.feature_importances_)]}
    return None


def downsample_curve(fpr: np.ndarray, tpr: np.ndarray, max_points: int = 150) -> list[dict]:
    idx = np.unique(np.linspace(0, len(fpr) - 1, min(max_points, len(fpr))).astype(int))
    return [{"fpr": _r(fpr[i]), "tpr": _r(tpr[i])} for i in idx]


def residual_histogram(residuals: np.ndarray) -> list[dict]:
    bound = float(np.ceil(np.percentile(np.abs(residuals), 99.5)))
    edges = np.linspace(-bound, bound, 17)
    clipped = np.clip(residuals, -bound, bound)
    counts, edges = np.histogram(clipped, bins=edges)
    return [{"label": f"{lo:.1f} to {hi:.1f}", "bin_start": _r(lo), "bin_end": _r(hi), "count": int(c)} for lo, hi, c in zip(edges[:-1], edges[1:], counts)]


# ---------------------------------------------------------------------------- main flow


def train_all(df: pd.DataFrame) -> dict:
    X = df[config.FEATURES]
    y_reg = df[config.REGRESSION_TARGET].to_numpy(dtype=float)
    y_cls = encode_placement(df[config.CLASSIFICATION_TARGET])

    # One split, stratified on placement status, used by both tasks.
    idx_train, idx_test = train_test_split(np.arange(len(df)), test_size=config.TEST_SIZE, random_state=RS, stratify=y_cls)
    X_train, X_test = X.iloc[idx_train], X.iloc[idx_test]
    print(f"Split: {len(idx_train)} train / {len(idx_test)} test (stratified on placement_status)")

    # ---- Task A: exam score regression
    print("Comparing regression models (5-fold CV on training data)…")
    reg_rows = compare_regression(X_train, y_reg[idx_train])
    reg_complexity = {c.name: c.complexity for c in regression_candidates()}
    reg_name, reg_why = select_with_one_se(reg_rows, "cv_rmse_mean", "cv_rmse_std", higher_is_better=False, complexity=reg_complexity)
    reg_cand = next(c for c in regression_candidates() if c.name == reg_name)
    reg_pipeline = build_pipeline(reg_cand.estimator, reg_cand.scale).fit(X_train, y_reg[idx_train])
    reg_pred = reg_pipeline.predict(X_test)
    reg_test = regression_scores(y_reg[idx_test], reg_pred)
    baseline_reg = build_pipeline(regression_candidates()[0].estimator, False).fit(X_train, y_reg[idx_train])
    reg_baseline_test = regression_scores(y_reg[idx_test], baseline_reg.predict(X_test))
    print(f"Selected regression model: {reg_name} → test MAE {reg_test['mae']:.3f}, RMSE {reg_test['rmse']:.3f}, R² {reg_test['r2']:.3f}")

    rng = np.random.default_rng(RS)
    avp_idx = rng.choice(len(idx_test), size=min(600, len(idx_test)), replace=False)
    residuals = y_reg[idx_test] - reg_pred

    # Out-of-fold predictions for every record (each predicted by a model that never saw it),
    # used for the dataset-wide risk overview.
    oof = cross_val_predict(build_pipeline(reg_cand.estimator, reg_cand.scale), X, y_reg, cv=KFold(config.CV_FOLDS, shuffle=True, random_state=RS))

    # ---- Task B: placement classification (exam_score is NOT an input: target leakage)
    print("Comparing classification models (stratified 5-fold CV on training data)…")
    cls_rows = compare_classification(X_train, y_cls[idx_train])
    cls_complexity = {c.name: c.complexity for c in classification_candidates()}
    cls_name, cls_why = select_with_one_se(cls_rows, "cv_balanced_accuracy_mean", "cv_balanced_accuracy_std", higher_is_better=True, complexity=cls_complexity)
    cls_cand = next(c for c in classification_candidates() if c.name == cls_name)
    cls_pipeline = build_pipeline(cls_cand.estimator, cls_cand.scale).fit(X_train, y_cls[idx_train])
    proba = cls_pipeline.predict_proba(X_test)[:, 1]
    cls_pred = (proba >= 0.5).astype(int)
    cls_test = classification_scores(y_cls[idx_test], cls_pred, proba)
    baseline_cls = build_pipeline(DummyClassifier(strategy="most_frequent"), False).fit(X_train, y_cls[idx_train])
    cls_baseline_test = classification_scores(y_cls[idx_test], baseline_cls.predict(X_test), baseline_cls.predict_proba(X_test)[:, 1])
    print(f"Selected classifier: {cls_name} → test accuracy {cls_test['accuracy']:.3f}, balanced acc {cls_test['balanced_accuracy']:.3f}, AUC {cls_test['roc_auc']:.3f}, recall(Not Placed) {cls_test['recall_not_placed']:.3f}")

    cm = confusion_matrix(y_cls[idx_test], cls_pred, labels=[0, 1])
    p, r, f, s = precision_recall_fscore_support(y_cls[idx_test], cls_pred, labels=[0, 1], zero_division=0)
    fpr, tpr, _ = roc_curve(y_cls[idx_test], proba)

    print("Computing permutation importance on the test set…")
    reg_importance = permutation_importance_set(reg_pipeline, X_test, y_reg[idx_test], "r2", reg_name, "Mean decrease in R²")
    cls_importance = permutation_importance_set(cls_pipeline, X_test, y_cls[idx_test], "roc_auc", cls_name, "Mean decrease in ROC-AUC")

    clf_why_extra = " Balanced accuracy (the mean of Placed and Not Placed recall) was used for selection so that the minority Not Placed class counts as much as the majority."
    metrics = {
        "trained_at": pd.Timestamp.now(tz="UTC").isoformat(),
        "dataset_rows": int(len(df)),
        "train_size": int(len(idx_train)),
        "test_size": int(len(idx_test)),
        "random_state": RS,
        "features": config.FEATURES,
        "regression": {
            "selected_model": reg_name,
            "selection_rationale": reg_why + " Selection used cross-validated RMSE on the training set only; the test set was evaluated once afterwards.",
            "cv_folds": config.CV_FOLDS,
            "comparison": reg_rows,
            "baseline_test_metrics": reg_baseline_test,
            "test_metrics": reg_test,
            "actual_vs_predicted": [{"actual": _r(y_reg[idx_test][i], 2), "predicted": _r(reg_pred[i], 2)} for i in avp_idx],
            "residual_histogram": residual_histogram(residuals),
        },
        "classification": {
            "selected_model": cls_name,
            "selection_rationale": cls_why + clf_why_extra,
            "cv_folds": config.CV_FOLDS,
            "positive_label": config.PLACED,
            "comparison": cls_rows,
            "baseline_test_metrics": cls_baseline_test,
            "test_metrics": cls_test,
            "confusion_matrix": {"labels": config.PLACEMENT_LABELS, "matrix": cm.astype(int).tolist()},
            "classification_report": [
                {"label": config.PLACEMENT_LABELS[i], "precision": _r(p[i]), "recall": _r(r[i]), "f1": _r(f[i]), "support": int(s[i])} for i in (0, 1)
            ],
            "roc_curve": downsample_curve(fpr, tpr),
        },
    }

    training_medians = {f: float(X_train[f].median()) for f in config.FEATURES}
    metadata = {
        "metrics": metrics,
        "feature_importance": {"regression": reg_importance, "classification": cls_importance},
        "reference_values": training_medians,
        "decision_threshold": 0.5,
    }
    return {
        "exam_pipeline": reg_pipeline,
        "placement_pipeline": cls_pipeline,
        "metadata": metadata,
        "oof_predictions": oof,
        "plots": {
            "y_test_reg": y_reg[idx_test],
            "reg_pred": reg_pred,
            "y_test_cls": y_cls[idx_test],
            "proba": proba,
            "cm": cm,
        },
    }
