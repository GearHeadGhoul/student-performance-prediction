"""Descriptive statistics, correlations and data-driven insights computed from the CSV.

Every number and every insight sentence is derived from the data at runtime;
nothing here is hard-coded to the expected dataset values.
"""

from __future__ import annotations

import math

import numpy as np
import pandas as pd

from app import config

RELATIONSHIP_FEATURES = ["study_hours", "attendance", "assignments_completed", "previous_score"]
SCATTER_SAMPLE_SIZE = 600
HIGH_ATTENDANCE = 80.0


def _r(value: float, digits: int = 4) -> float:
    return float(round(float(value), digits))


def _fmt_edge(value: float) -> str:
    return f"{value:g}" if float(value).is_integer() else f"{value:.1f}"


def histogram(values: pd.Series, edges: np.ndarray) -> list[dict]:
    counts, edges = np.histogram(values, bins=edges)  # last bin is closed on the right
    return [
        {"label": f"{_fmt_edge(lo)}-{_fmt_edge(hi)}", "bin_start": _r(lo), "bin_end": _r(hi), "count": int(c)}
        for lo, hi, c in zip(edges[:-1], edges[1:], counts)
    ]


def column_histogram(df: pd.DataFrame, column: str) -> list[dict]:
    values = df[column]
    if column == "assignments_completed":
        # One bar per whole number of assignments.
        lo, hi = int(values.min()), int(values.max())
        counts = values.round().astype(int).value_counts().reindex(range(lo, hi + 1), fill_value=0)
        return [{"label": str(k), "bin_start": float(k), "bin_end": float(k + 1), "count": int(v)} for k, v in counts.items()]
    edges = np.linspace(values.min(), values.max(), 13)
    return histogram(values, edges)


def exam_score_distribution(scores: pd.Series) -> list[dict]:
    """10-point score ranges from the lowest observed decile up to 100."""
    start = max(0, int(math.floor(scores.min() / 10) * 10))
    edges = np.arange(start, 101, 10, dtype=float)
    if len(edges) < 2:
        edges = np.array([start, 100.0])
    return histogram(scores, edges)


def box_stats(group: str, values: pd.Series) -> dict:
    q1, median, q3 = values.quantile([0.25, 0.5, 0.75])
    iqr = q3 - q1
    low_fence, high_fence = q1 - 1.5 * iqr, q3 + 1.5 * iqr
    inside = values[(values >= low_fence) & (values <= high_fence)]
    return {
        "group": group,
        "count": int(values.size),
        "min": _r(values.min()),
        "q1": _r(q1),
        "median": _r(median),
        "q3": _r(q3),
        "max": _r(values.max()),
        "mean": _r(values.mean()),
        "whisker_low": _r(inside.min()),
        "whisker_high": _r(inside.max()),
        "n_outliers": int(((values < low_fence) | (values > high_fence)).sum()),
    }


def outlier_report(df: pd.DataFrame) -> list[dict]:
    rows = []
    for col in config.NUMERIC_COLUMNS:
        q1, q3 = df[col].quantile([0.25, 0.75])
        iqr = q3 - q1
        lo, hi = q1 - 1.5 * iqr, q3 + 1.5 * iqr
        rows.append({"column": col, "lower_fence": _r(lo), "upper_fence": _r(hi), "n_outliers": int(((df[col] < lo) | (df[col] > hi)).sum())})
    return rows


def relationship(df: pd.DataFrame, feature: str, sample: pd.DataFrame) -> dict:
    x = df[feature]
    edges = np.linspace(x.min(), x.max(), 7)
    bins = pd.cut(x, bins=edges, include_lowest=True)
    grouped = df.groupby(bins, observed=False)[config.REGRESSION_TARGET].agg(["mean", "count"])
    binned = [
        {"label": f"{_fmt_edge(interval.left if i else edges[0])}-{_fmt_edge(interval.right)}", "mean_exam_score": _r(row["mean"]) if row["count"] else 0.0, "count": int(row["count"])}
        for i, (interval, row) in enumerate(grouped.iterrows())
    ]
    return {
        "feature": feature,
        "pearson": _r(x.corr(df[config.REGRESSION_TARGET])),
        "sample": [{"x": _r(a, 2), "y": _r(b, 2)} for a, b in zip(sample[feature], sample[config.REGRESSION_TARGET])],
        "binned_means": binned,
    }


def _strength(r: float) -> str:
    a = abs(r)
    if a >= 0.7:
        return "strong"
    if a >= 0.4:
        return "moderate"
    if a >= 0.2:
        return "weak"
    return "very weak"


LABELS = {
    "study_hours": "Study hours",
    "attendance": "Attendance",
    "sleep_hours": "Sleep hours",
    "internet_usage": "Internet usage",
    "assignments_completed": "Assignments completed",
    "previous_score": "Previous score",
}


def generate_insights(df: pd.DataFrame, target_corr: list[dict]) -> list[dict]:
    exam = df[config.REGRESSION_TARGET]
    placed = df[config.CLASSIFICATION_TARGET] == config.PLACED
    insights: list[dict] = [
        {"id": "avg", "kind": "info", "text": f"Average exam score is {exam.mean():.2f} with a placement rate of {placed.mean() * 100:.2f}%."}
    ]

    ranked = sorted(target_corr, key=lambda t: abs(t["pearson"]), reverse=True)
    top = ranked[0]
    direction = "positive" if top["pearson"] > 0 else "negative"
    insights.append({
        "id": "top_corr",
        "kind": "trend",
        "text": f"{LABELS[top['feature']]} shows the strongest association with exam score: a {_strength(top['pearson'])} {direction} correlation (r = {top['pearson']:.2f}).",
    })

    not_placed = int((~placed).sum())
    insights.append({"id": "not_placed", "kind": "warning", "text": f"{not_placed / len(df) * 100:.2f}% of students ({not_placed:,}) are recorded as Not Placed."})

    high_att = df["attendance"] >= HIGH_ATTENDANCE
    if high_att.any() and (~high_att).any():
        hi_mean, lo_mean = exam[high_att].mean(), exam[~high_att].mean()
        comparison = "higher" if hi_mean > lo_mean else "lower"
        insights.append({
            "id": "attendance",
            "kind": "stat",
            "text": f"{high_att.mean() * 100:.1f}% of students have attendance of {HIGH_ATTENDANCE:g}% or more; their average exam score ({hi_mean:.1f}) is {comparison} than the rest ({lo_mean:.1f}).",
        })

    negatives = [t for t in ranked if t["pearson"] < 0]
    if negatives:
        neg = negatives[0]
        insights.append({"id": "negative", "kind": "trend", "text": f"{LABELS[neg['feature']]} is the only negatively associated feature (r = {neg['pearson']:.2f})." if len(negatives) == 1 else f"{LABELS[neg['feature']]} has the strongest negative association with exam score (r = {neg['pearson']:.2f})."})

    at_cap = int((exam >= 100).sum())
    if at_cap:
        insights.append({"id": "cap", "kind": "info", "text": f"{at_cap:,} records ({at_cap / len(df) * 100:.1f}%) have an exam score of exactly 100, so scores are capped at the top of the scale."})
    return insights


def compute_statistics(df: pd.DataFrame) -> dict:
    numeric = df[config.NUMERIC_COLUMNS]
    descriptive = []
    for col in config.NUMERIC_COLUMNS:
        s = numeric[col]
        descriptive.append({
            "column": col,
            "count": int(s.count()),
            "mean": _r(s.mean()),
            "median": _r(s.median()),
            "std": _r(s.std()),
            "min": _r(s.min()),
            "q1": _r(s.quantile(0.25)),
            "q3": _r(s.quantile(0.75)),
            "max": _r(s.max()),
        })

    corr = numeric.corr(method="pearson")
    spearman = numeric.corr(method="spearman")
    target_corr = [
        {"feature": f, "pearson": _r(corr.loc[f, config.REGRESSION_TARGET]), "spearman": _r(spearman.loc[f, config.REGRESSION_TARGET])}
        for f in config.FEATURES
    ]

    sample = df.sample(n=min(SCATTER_SAMPLE_SIZE, len(df)), random_state=config.RANDOM_STATE)
    exam = df[config.REGRESSION_TARGET]

    return {
        "descriptive": descriptive,
        "correlation": {"columns": config.NUMERIC_COLUMNS, "matrix": [[_r(v) for v in row] for row in corr.to_numpy()]},
        "target_correlations": target_corr,
        "histograms": {col: column_histogram(df, col) for col in config.NUMERIC_COLUMNS},
        "exam_score_distribution": exam_score_distribution(exam),
        "relationships": [relationship(df, f, sample) for f in RELATIONSHIP_FEATURES],
        "exam_score_by_placement": [
            box_stats(label, exam[df[config.CLASSIFICATION_TARGET] == label]) for label in (config.PLACED, config.NOT_PLACED)
        ],
        "outliers": outlier_report(df),
        "exam_score_at_100": int((exam >= 100).sum()),
        "insights": generate_insights(df, target_corr),
    }
