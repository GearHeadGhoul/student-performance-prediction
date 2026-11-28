"""Central configuration: paths, column definitions, split settings and risk thresholds."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent

DATA_PATH = Path(os.environ.get("STUDENT_DATA_PATH", PROJECT_DIR / "data" / "student_performance.csv"))
MODELS_DIR = Path(os.environ.get("STUDENT_MODELS_DIR", BACKEND_DIR / "models"))
REPORTS_DIR = Path(os.environ.get("STUDENT_REPORTS_DIR", BACKEND_DIR / "reports"))
FIGURES_DIR = REPORTS_DIR / "figures"

EXAM_MODEL_PATH = MODELS_DIR / "exam_score_model.joblib"
PLACEMENT_MODEL_PATH = MODELS_DIR / "placement_model.joblib"
METADATA_PATH = MODELS_DIR / "model_metadata.json"
OOF_PREDICTIONS_PATH = MODELS_DIR / "oof_exam_predictions.joblib"

# Exact CSV column names. Display labels live in the frontend only.
FEATURES: list[str] = [
    "study_hours",
    "attendance",
    "sleep_hours",
    "internet_usage",
    "assignments_completed",
    "previous_score",
]
REGRESSION_TARGET = "exam_score"
CLASSIFICATION_TARGET = "placement_status"
NUMERIC_COLUMNS: list[str] = [*FEATURES, REGRESSION_TARGET]
EXPECTED_COLUMNS: list[str] = [*NUMERIC_COLUMNS, CLASSIFICATION_TARGET]

PLACED = "Placed"
NOT_PLACED = "Not Placed"
PLACEMENT_LABELS: list[str] = [NOT_PLACED, PLACED]  # index == encoded value

# Physically plausible bounds used by dataset validation (not the model input ranges).
PLAUSIBLE_RANGES: dict[str, tuple[float, float]] = {
    "study_hours": (0, 24),
    "attendance": (0, 100),
    "sleep_hours": (0, 24),
    "internet_usage": (0, 24),
    "assignments_completed": (0, 100),
    "previous_score": (0, 100),
    "exam_score": (0, 100),
}

# Accepted input ranges for the prediction API (the range covered by the training data).
INPUT_RANGES: dict[str, tuple[float, float]] = {
    "study_hours": (1, 11),
    "attendance": (40, 100),
    "sleep_hours": (4, 9),
    "internet_usage": (1, 11),
    "assignments_completed": (0, 20),
    "previous_score": (35, 95),
}

TEST_SIZE = 0.2
RANDOM_STATE = 42
CV_FOLDS = 5


@dataclass(frozen=True)
class RiskThresholds:
    """Academic risk bands on predicted exam score.

    These are initial project definitions, not validated institutional standards.
    Override with the RISK_HIGH_BELOW / RISK_MEDIUM_BELOW environment variables.
    """

    high_risk_below: float = 60.0
    medium_risk_below: float = 75.0

    def categorize(self, score: float) -> str:
        if score < self.high_risk_below:
            return "High Risk"
        if score < self.medium_risk_below:
            return "Medium Risk"
        return "Low Risk"


def load_risk_thresholds() -> RiskThresholds:
    thresholds = RiskThresholds(
        high_risk_below=float(os.environ.get("RISK_HIGH_BELOW", 60)),
        medium_risk_below=float(os.environ.get("RISK_MEDIUM_BELOW", 75)),
    )
    if thresholds.high_risk_below >= thresholds.medium_risk_below:
        raise ValueError("RISK_HIGH_BELOW must be lower than RISK_MEDIUM_BELOW")
    return thresholds


CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
