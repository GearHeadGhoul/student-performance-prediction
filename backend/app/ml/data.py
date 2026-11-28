"""Dataset loading and validation.

Validation only *reports* problems. Records are never silently removed: the caller
decides what to do, and every decision is documented in the validation report.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd

from app import config


class DatasetError(RuntimeError):
    """Raised when the dataset is missing or structurally unusable."""


@dataclass
class Check:
    name: str
    passed: bool
    detail: str
    severity: str = "error"  # "error" blocks training, "warning" is informational


@dataclass
class ValidationReport:
    path: str
    n_rows: int = 0
    n_columns: int = 0
    checks: list[Check] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return all(c.passed for c in self.checks if c.severity == "error")

    def add(self, name: str, passed: bool, detail: str, severity: str = "error") -> None:
        self.checks.append(Check(name, bool(passed), detail, severity))

    def to_dict(self) -> dict:
        return {"path": Path(self.path).name, "n_rows": self.n_rows, "n_columns": self.n_columns, "ok": self.ok, "checks": [asdict(c) for c in self.checks]}


def load_raw(path: Path = config.DATA_PATH) -> pd.DataFrame:
    if not path.exists():
        raise DatasetError(f"Dataset not found: expected {path.name} in the data/ folder.")
    return pd.read_csv(path)


def validate(df: pd.DataFrame, path: Path = config.DATA_PATH) -> ValidationReport:
    report = ValidationReport(path=str(path), n_rows=len(df), n_columns=df.shape[1])

    missing_cols = [c for c in config.EXPECTED_COLUMNS if c not in df.columns]
    extra_cols = [c for c in df.columns if c not in config.EXPECTED_COLUMNS]
    report.add("expected_columns_present", not missing_cols, f"Missing columns: {missing_cols}" if missing_cols else "All 8 expected columns are present.")
    report.add("column_count", df.shape[1] == len(config.EXPECTED_COLUMNS), f"{df.shape[1]} columns found, {len(config.EXPECTED_COLUMNS)} expected." + (f" Unexpected: {extra_cols}" if extra_cols else ""))
    if missing_cols:
        return report

    non_numeric = [c for c in config.NUMERIC_COLUMNS if not pd.api.types.is_numeric_dtype(df[c])]
    report.add("numeric_dtypes", not non_numeric, f"Non-numeric columns: {non_numeric}" if non_numeric else "All 7 numerical columns have numeric dtypes: " + ", ".join(f"{c}={df[c].dtype}" for c in config.NUMERIC_COLUMNS))

    if "assignments_completed" not in non_numeric:
        values = df["assignments_completed"].dropna()
        whole = bool(np.all(np.isclose(values, np.round(values))))
        report.add("assignments_whole_numbers", whole, "assignments_completed contains only whole numbers." if whole else "assignments_completed contains fractional values.", "warning")

    missing = df[config.EXPECTED_COLUMNS].isna().sum()
    n_missing = int(missing.sum())
    report.add("missing_values", n_missing == 0, "No missing values." if n_missing == 0 else "Missing values per column: " + ", ".join(f"{c}={int(v)}" for c, v in missing.items() if v))

    n_dup = int(df.duplicated().sum())
    report.add(
        "duplicate_rows",
        True,
        f"{n_dup} fully duplicated rows found. They are kept: with rounded measurements, two students can legitimately share identical values."
        if n_dup
        else "No fully duplicated rows.",
        "warning",
    )

    for col in config.NUMERIC_COLUMNS:
        if col in non_numeric:
            continue
        lo, hi = config.PLAUSIBLE_RANGES[col]
        bad = int(((df[col] < lo) | (df[col] > hi)).sum())
        report.add(f"range_{col}", bad == 0, f"{col}: observed {df[col].min():g}–{df[col].max():g}; {bad} values outside plausible range [{lo}, {hi}].")

    for col, (lo, hi) in config.INPUT_RANGES.items():
        if col in non_numeric:
            continue
        outside = int(((df[col] < lo) | (df[col] > hi)).sum())
        report.add(f"input_range_{col}", outside == 0, f"{col}: {outside} values outside the prediction-form range [{lo}, {hi}].", "warning")

    labels = set(df[config.CLASSIFICATION_TARGET].dropna().astype(str).str.strip().unique())
    invalid = labels - set(config.PLACEMENT_LABELS)
    report.add("placement_categories", not invalid, f"placement_status values: {sorted(labels)}" + (f"; invalid: {sorted(invalid)}" if invalid else ""))

    return report


def load_dataset(path: Path = config.DATA_PATH) -> pd.DataFrame:
    """Load and validate the CSV; raise if it is unusable for training/serving."""
    df = load_raw(path)
    report = validate(df, path)
    if not report.ok:
        failed = [f"{c.name}: {c.detail}" for c in report.checks if not c.passed and c.severity == "error"]
        raise DatasetError("Dataset failed validation: " + " | ".join(failed))
    df = df[config.EXPECTED_COLUMNS].copy()
    df[config.CLASSIFICATION_TARGET] = df[config.CLASSIFICATION_TARGET].astype(str).str.strip()
    return df


def encode_placement(series: pd.Series) -> np.ndarray:
    """Placed -> 1, Not Placed -> 0 (positive class is Placed)."""
    return (series == config.PLACED).astype(int).to_numpy()
