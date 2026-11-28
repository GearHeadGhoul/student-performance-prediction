"""Exploratory data analysis on the real CSV (adapted from the partial notebook's methodology).

Prints the EDA steps and saves figures to reports/figures/ (served by the API).
Usage:  python scripts/run_eda.py
"""

from __future__ import annotations

import _bootstrap  # noqa: F401
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns

from app import config
from app.ml import figures
from app.ml.data import load_dataset
from app.ml.statistics import compute_statistics

# Reference values from the project brief, used ONLY to sanity-check the recomputed EDA output.
REFERENCE_CORRELATIONS = {
    "study_hours": 0.563,
    "assignments_completed": 0.388,
    "previous_score": 0.319,
    "attendance": 0.223,
    "sleep_hours": 0.145,
    "internet_usage": -0.152,
}

PALETTE = {config.PLACED: "#2557e0", config.NOT_PLACED: "#e5484d"}


def section(title: str) -> None:
    print(f"\n{'=' * 70}\n{title}\n{'=' * 70}")


def main() -> None:
    sns.set_theme(style="whitegrid", context="notebook")
    df = load_dataset()
    figures.reset_group("eda")

    section("1-2. First five records")
    print(df.head().to_string())

    section("3-4. Dataset info and data types")
    df.info()

    section("5. Descriptive statistics")
    print(df.describe().T.round(3).to_string())

    section("6. exam_score distribution")
    exam = df[config.REGRESSION_TARGET]
    print(f"mean {exam.mean():.2f}, median {exam.median():.2f}, std {exam.std():.2f}, skew {exam.skew():.2f}")
    print(f"records at the 100-point cap: {(exam >= 100).sum():,} ({(exam >= 100).mean() * 100:.1f}%)")
    fig, ax = plt.subplots(figsize=(8, 4.5))
    sns.histplot(exam, bins=30, color="#3a6ff0", ax=ax)
    ax.set(title="Distribution of exam_score", xlabel="Exam score", ylabel="Number of students")
    figures.save(fig, "eda_exam_score_distribution", "Exam score distribution", "Scores are concentrated near the top of the scale, with a spike at the 100-point cap.", "eda")

    section("7. placement_status distribution")
    counts = df[config.CLASSIFICATION_TARGET].value_counts()
    print(counts.to_string())
    print(f"Placed share: {counts.get(config.PLACED, 0) / len(df):.4f}  → imbalanced classes")
    fig, ax = plt.subplots(figsize=(6, 4))
    sns.countplot(x=df[config.CLASSIFICATION_TARGET], hue=df[config.CLASSIFICATION_TARGET], palette=PALETTE, legend=False, ax=ax)
    ax.set(title="Placement status (target distribution)", xlabel="", ylabel="Number of students")
    for p in ax.patches:
        ax.annotate(f"{int(p.get_height()):,}", (p.get_x() + p.get_width() / 2, p.get_height()), ha="center", va="bottom")
    figures.save(fig, "eda_placement_distribution", "Placement status distribution", "Placed students outnumber Not Placed roughly five to one, so accuracy alone is a misleading metric.", "eda")

    section("8. Correlations (Pearson)")
    corr = df[config.NUMERIC_COLUMNS].corr()
    print(corr.round(3).to_string())
    print("\nCorrelation with exam_score vs reference values from the brief:")
    for feature, ref in REFERENCE_CORRELATIONS.items():
        got = corr.loc[feature, config.REGRESSION_TARGET]
        flag = "ok" if abs(got - ref) < 0.01 else "DIFFERS"
        print(f"  {feature:<24} computed {got:+.3f}   reference {ref:+.3f}   {flag}")
    fig, ax = plt.subplots(figsize=(8, 6.5))
    sns.heatmap(corr, annot=True, fmt=".2f", cmap="RdBu_r", vmin=-1, vmax=1, square=True, ax=ax, cbar_kws={"shrink": 0.8})
    ax.set_title("Correlation heatmap (Pearson r)")
    figures.save(fig, "eda_correlation_heatmap", "Correlation heatmap", "Pairwise Pearson correlations between the numerical columns.", "eda")

    section("9-12. Feature vs exam_score relationships")
    sample = df.sample(n=1500, random_state=config.RANDOM_STATE)
    fig, axes = plt.subplots(2, 2, figsize=(11, 8.5))
    for ax, feature in zip(axes.ravel(), ["study_hours", "attendance", "assignments_completed", "previous_score"]):
        sns.regplot(data=sample, x=feature, y=config.REGRESSION_TARGET, ax=ax, scatter_kws={"alpha": 0.25, "s": 10, "color": "#3a6ff0"}, line_kws={"color": "#13224f"})
        r = corr.loc[feature, config.REGRESSION_TARGET]
        ax.set_title(f"{feature} vs exam_score (r = {r:.2f})")
        print(f"  {feature:<24} r = {r:+.3f}")
    fig.tight_layout()
    figures.save(fig, "eda_feature_relationships", "Feature vs exam score", "Random sample of 1,500 records with a least-squares line. Associations, not causal effects.", "eda")

    section("13. Exam score by placement status")
    grouped = df.groupby(config.CLASSIFICATION_TARGET)[config.REGRESSION_TARGET].describe()
    print(grouped.round(2).to_string())
    max_not_placed = exam[df[config.CLASSIFICATION_TARGET] == config.NOT_PLACED].max()
    min_placed = exam[df[config.CLASSIFICATION_TARGET] == config.PLACED].min()
    print(f"max exam_score among Not Placed: {max_not_placed:.2f}; min among Placed: {min_placed:.2f}")
    print("→ exam_score almost separates the classes, so it must NOT be a placement-model input (target leakage).")
    fig, ax = plt.subplots(figsize=(7, 4.5))
    sns.boxplot(data=df, x=config.CLASSIFICATION_TARGET, y=config.REGRESSION_TARGET, hue=config.CLASSIFICATION_TARGET, palette=PALETTE, legend=False, ax=ax)
    ax.set(title="Exam score by placement status", xlabel="", ylabel="Exam score")
    figures.save(fig, "eda_exam_by_placement", "Exam score by placement", "Exam score separates the two placement groups, which is why the placement model does not use it.", "eda")

    section("14. Potential outliers (1.5 × IQR rule)")
    stats = compute_statistics(df)
    for o in stats["outliers"]:
        print(f"  {o['column']:<24} fences [{o['lower_fence']:.2f}, {o['upper_fence']:.2f}]  flagged {o['n_outliers']}")
    print("Flagged values are kept: they lie inside plausible ranges and may be genuine students.")
    fig, axes = plt.subplots(1, len(config.NUMERIC_COLUMNS), figsize=(15, 4))
    for ax, col in zip(axes, config.NUMERIC_COLUMNS):
        sns.boxplot(y=df[col], ax=ax, color="#8db4fd")
        ax.set_title(col, fontsize=9)
        ax.set_ylabel("")
    fig.tight_layout()
    figures.save(fig, "eda_outlier_boxplots", "Outlier box plots", "Per-column box plots; points beyond the whiskers are flagged by the IQR rule but retained.", "eda")

    section("15. Interpretation (generated from the data)")
    for insight in stats["insights"]:
        print(f"  - {insight['text']}")
    print("  - These are observational associations; they do not show that changing a habit would change a score.")


if __name__ == "__main__":
    pd.set_option("display.width", 140)
    main()
