"""Loads the CSV once and serves summaries, filtered pages, exports and statistics."""

from __future__ import annotations

import io
import json
from functools import cached_property

import pandas as pd

from app import config
from app.ml.data import DatasetError, load_dataset, validate
from app.ml.statistics import compute_statistics


class DatasetService:
    def __init__(self) -> None:
        self.error: str | None = None
        self.df: pd.DataFrame | None = None
        try:
            self.df = load_dataset(config.DATA_PATH)
            # Pre-computed lowercase text of each row for the free-text search.
            self._search_text = self.df.astype(str).agg(" | ".join, axis=1).str.lower()
        except DatasetError as exc:
            self.error = str(exc)

    @property
    def loaded(self) -> bool:
        return self.df is not None

    def require(self) -> pd.DataFrame:
        if self.df is None:
            raise DatasetError(self.error or "Dataset is not available.")
        return self.df

    @cached_property
    def summary(self) -> dict:
        df = self.require()
        report = validate(df, config.DATA_PATH)
        counts = df[config.CLASSIFICATION_TARGET].value_counts()
        missing = df.isna().sum()
        return {
            "n_records": int(len(df)),
            "n_columns": int(df.shape[1]),
            "missing_values": int(missing.sum()),
            "duplicate_rows": int(df.duplicated().sum()),
            "avg_exam_score": round(float(df[config.REGRESSION_TARGET].mean()), 4),
            "avg_attendance": round(float(df["attendance"].mean()), 4),
            "placement_rate": round(float((df[config.CLASSIFICATION_TARGET] == config.PLACED).mean()), 6),
            "placement_counts": {label: int(counts.get(label, 0)) for label in (config.PLACED, config.NOT_PLACED)},
            "columns": [
                {
                    "name": col,
                    "dtype": str(df[col].dtype),
                    "role": "feature" if col in config.FEATURES else "target",
                    "missing": int(missing[col]),
                }
                for col in df.columns
            ],
            "validation_ok": report.ok,
        }

    @cached_property
    def statistics(self) -> dict:
        return compute_statistics(self.require())

    def filter(self, search: str | None, placement_status: str | None, sort_by: str | None, sort_order: str) -> pd.DataFrame:
        df = self.require()
        mask = pd.Series(True, index=df.index)
        if placement_status:
            mask &= df[config.CLASSIFICATION_TARGET] == placement_status
        if search and search.strip():
            mask &= self._search_text.str.contains(search.strip().lower(), regex=False)
        result = df[mask]
        if sort_by:
            result = result.sort_values(sort_by, ascending=sort_order == "asc", kind="mergesort")
        return result

    def page(self, page: int, page_size: int, **filters) -> dict:
        filtered = self.filter(**filters)
        total = len(filtered)
        total_pages = max(1, -(-total // page_size))
        page = min(page, total_pages)
        chunk = filtered.iloc[(page - 1) * page_size : page * page_size]
        rows = json.loads(chunk.to_json(orient="records"))
        for row, index in zip(rows, chunk.index):
            row["row_index"] = int(index)  # position in the original CSV (display only)
        return {"page": page, "page_size": page_size, "total": total, "total_pages": total_pages, "rows": rows}

    def export_csv(self, **filters) -> str:
        buffer = io.StringIO()
        self.filter(**filters).to_csv(buffer, index=False)
        return buffer.getvalue()
