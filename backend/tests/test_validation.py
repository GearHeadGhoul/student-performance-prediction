"""Unit tests for dataset validation logic (small hand-built frames, not the real dataset)."""

import pandas as pd
import pytest

from app import config
from app.ml.data import validate


def make_frame(**overrides) -> pd.DataFrame:
    row = {
        "study_hours": 5.0,
        "attendance": 80.0,
        "sleep_hours": 7.0,
        "internet_usage": 3.0,
        "assignments_completed": 12,
        "previous_score": 70.0,
        "exam_score": 85.0,
        "placement_status": "Placed",
    }
    frame = pd.DataFrame([row, {**row, "exam_score": 60.0, "placement_status": "Not Placed"}])
    for key, value in overrides.items():
        frame.loc[0, key] = value
    return frame


def check(report, name):
    return next(c for c in report.checks if c.name == name)


def test_valid_frame_passes():
    report = validate(make_frame())
    assert report.ok
    assert report.n_columns == len(config.EXPECTED_COLUMNS)


def test_missing_column_fails():
    report = validate(make_frame().drop(columns=["sleep_hours"]))
    assert not report.ok
    assert "sleep_hours" in check(report, "expected_columns_present").detail


def test_invalid_category_fails():
    report = validate(make_frame(placement_status="Maybe"))
    assert not check(report, "placement_categories").passed


def test_out_of_range_value_fails():
    report = validate(make_frame(attendance=140.0))
    assert not check(report, "range_attendance").passed


def test_missing_values_reported():
    frame = make_frame()
    frame.loc[1, "study_hours"] = None
    report = validate(frame)
    assert not check(report, "missing_values").passed


def test_duplicates_are_reported_not_fatal():
    frame = pd.concat([make_frame(), make_frame()], ignore_index=True)
    report = validate(frame)
    dup = check(report, "duplicate_rows")
    assert dup.severity == "warning" and "2 fully duplicated rows" in dup.detail
    assert report.ok


@pytest.mark.parametrize("score,expected", [(59.9, "High Risk"), (60, "Medium Risk"), (74.99, "Medium Risk"), (75, "Low Risk")])
def test_risk_thresholds(score, expected):
    assert config.RiskThresholds().categorize(score) == expected
