"""Per-prediction explanations.

For each feature we replace the student's value with the training-set median and
measure how much the model output changes. For the linear models this equals the
exact additive contribution; for tree ensembles it is a local, model-agnostic
approximation. Either way it describes the *model's* behaviour, not causation.
"""

from __future__ import annotations

from typing import Callable

import pandas as pd

from app import config

LABELS = {
    "study_hours": "study hours",
    "attendance": "attendance",
    "sleep_hours": "sleep hours",
    "internet_usage": "internet usage",
    "assignments_completed": "assignments completed",
    "previous_score": "previous score",
}


def feature_contributions(predict: Callable[[pd.DataFrame], float], student: dict[str, float], reference: dict[str, float]) -> list[dict]:
    row = pd.DataFrame([student], columns=config.FEATURES)
    base = predict(row)
    contributions = []
    for feature in config.FEATURES:
        swapped = row.copy()
        swapped[feature] = reference[feature]
        contributions.append({
            "feature": feature,
            "value": float(student[feature]),
            "reference_value": float(reference[feature]),
            "contribution": round(float(base - predict(swapped)), 4),
        })
    return contributions


def _describe(c: dict, unit: str) -> str:
    return f"{LABELS[c['feature']]} ({c['value']:g} vs typical {c['reference_value']:g}, {c['contribution']:+.1f} {unit})"


def explain(contributions: list[dict], min_effect: float) -> tuple[list[dict], list[dict]]:
    ups = sorted([c for c in contributions if c["contribution"] >= min_effect], key=lambda c: -c["contribution"])[:2]
    downs = sorted([c for c in contributions if c["contribution"] <= -min_effect], key=lambda c: c["contribution"])[:2]
    return ups, downs


def exam_explanation(score: float, risk: str, contributions: list[dict]) -> str:
    ups, downs = explain(contributions, 0.5)
    parts = [f"The model predicts an exam score of {score:.1f} ({risk})."]
    if ups:
        parts.append("Compared with a typical student, the prediction is raised mostly by " + " and ".join(_describe(c, "pts") for c in ups) + ".")
    if downs:
        parts.append("It is lowered mostly by " + " and ".join(_describe(c, "pts") for c in downs) + ".")
    if not ups and not downs:
        parts.append("No single input moves the prediction by more than half a point from a typical student.")
    return " ".join(parts)


def _pct(probability: float) -> str:
    if probability > 0.999:
        return "above 99.9%"
    if probability < 0.001:
        return "below 0.1%"
    return f"{probability * 100:.1f}%"


def placement_explanation(probability: float, status: str, contributions: list[dict]) -> str:
    ups, downs = explain(contributions, 0.02)
    parts = [f"Estimated probability of placement is {_pct(probability)}, so the predicted status is {status}."]
    pct = lambda c: f"{LABELS[c['feature']]} ({c['contribution'] * 100:+.1f} pp)"  # noqa: E731
    if ups:
        parts.append("Inputs raising it most: " + ", ".join(pct(c) for c in ups) + ".")
    if downs:
        parts.append("Inputs lowering it most: " + ", ".join(pct(c) for c in downs) + ".")
    return " ".join(parts)
