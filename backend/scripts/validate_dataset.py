"""Validate student_performance.csv and write reports/validation_report.json.

Usage:  python scripts/validate_dataset.py [path/to/file.csv]
Exit code 1 if a blocking check fails. Nothing is ever removed from the data.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import _bootstrap  # noqa: F401

from app import config
from app.ml.data import DatasetError, load_raw, validate


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else config.DATA_PATH
    print(f"Validating {path}")
    try:
        df = load_raw(path)
    except DatasetError as exc:
        print(f"FAIL  {exc}")
        return 1

    report = validate(df, path)
    print(f"Rows: {report.n_rows:,}   Columns: {report.n_columns}\n")
    for check in report.checks:
        mark = "PASS" if check.passed else ("FAIL" if check.severity == "error" else "WARN")
        print(f"{mark:<5} {check.name:<32} {check.detail}")

    dupes = df[df.duplicated(keep=False)]
    if len(dupes):
        print(f"\nDuplicate rows (all copies, first 10 of {len(dupes)}):")
        print(dupes.head(10).to_string())
        print("Handling: duplicates are reported and KEPT. Values are rounded measurements, so identical rows can be different students.")

    config.REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out = config.REPORTS_DIR / "validation_report.json"
    out.write_text(json.dumps(report.to_dict(), indent=2), encoding="utf-8")
    print(f"\nOverall: {'VALID' if report.ok else 'INVALID'}  (report written to {out})")
    return 0 if report.ok else 1


if __name__ == "__main__":
    sys.exit(main())
