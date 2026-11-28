"""Pydantic request/response models."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.config import INPUT_RANGES


def _range(name: str, description: str) -> object:
    lo, hi = INPUT_RANGES[name]
    return Field(..., ge=lo, le=hi, description=f"{description} ({lo}–{hi})")


class StudentFeatures(BaseModel):
    """The six academic indicators, using the exact CSV column names."""

    model_config = ConfigDict(extra="forbid", json_schema_extra={"example": {
        "study_hours": 6, "attendance": 75, "sleep_hours": 7, "internet_usage": 4, "assignments_completed": 12, "previous_score": 70,
    }})

    study_hours: float = _range("study_hours", "Average daily study hours")
    attendance: float = _range("attendance", "Attendance percentage")
    sleep_hours: float = _range("sleep_hours", "Average nightly sleep hours")
    internet_usage: float = _range("internet_usage", "Average daily internet usage hours")
    assignments_completed: float = _range("assignments_completed", "Number of assignments completed")
    previous_score: float = _range("previous_score", "Previous assessment score")

    @field_validator("assignments_completed")
    @classmethod
    def whole_number(cls, value: float) -> float:
        if not float(value).is_integer():
            raise ValueError("must be a whole number")
        return value


RiskCategory = Literal["Low Risk", "Medium Risk", "High Risk"]
PlacementStatus = Literal["Placed", "Not Placed"]


class RiskThresholdsOut(BaseModel):
    high_risk_below: float
    medium_risk_below: float


class Contribution(BaseModel):
    feature: str
    value: float
    reference_value: float
    contribution: float


class ExamScorePrediction(BaseModel):
    predicted_exam_score: float
    risk_category: RiskCategory
    risk_thresholds: RiskThresholdsOut
    model_name: str
    model_test_mae: float
    model_test_r2: float
    contributions: list[Contribution]
    explanation: str


class PlacementPrediction(BaseModel):
    predicted_status: PlacementStatus
    probability_placed: float
    probability_not_placed: float
    decision_threshold: float
    model_name: str
    model_test_recall_not_placed: float
    contributions: list[Contribution]
    explanation: str


class HealthStatus(BaseModel):
    status: Literal["ok", "degraded"]
    dataset_loaded: bool
    models_loaded: bool
