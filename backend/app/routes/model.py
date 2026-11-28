from fastapi import APIRouter, Depends

from app.routes.deps import get_models
from app.schemas import ExamScorePrediction, PlacementPrediction, StudentFeatures
from app.services.model_service import ModelService

router = APIRouter(prefix="/api", tags=["model"])


@router.get("/model/metrics", summary="Cross-validation and held-out test metrics for both tasks")
def model_metrics(ms: ModelService = Depends(get_models)) -> dict:
    return ms.metrics


@router.get("/model/feature-importance", summary="Permutation and model-based feature importance")
def feature_importance(ms: ModelService = Depends(get_models)) -> dict:
    return ms.feature_importance


@router.get("/risk/overview", summary="Academic risk distribution from out-of-fold predicted scores")
def risk_overview(ms: ModelService = Depends(get_models)) -> dict:
    return ms.risk_overview()


@router.post("/predict/exam-score", response_model=ExamScorePrediction, summary="Predict exam score and academic risk")
def predict_exam_score(features: StudentFeatures, ms: ModelService = Depends(get_models)) -> dict:
    return ms.predict_exam(features.model_dump())


@router.post("/predict/placement", response_model=PlacementPrediction, summary="Predict placement status and probability")
def predict_placement(features: StudentFeatures, ms: ModelService = Depends(get_models)) -> dict:
    return ms.predict_placement(features.model_dump())
