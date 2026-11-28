from fastapi import Request

from app.services.dataset_service import DatasetService
from app.services.model_service import ModelService


def get_dataset(request: Request) -> DatasetService:
    return request.app.state.dataset


def get_models(request: Request) -> ModelService:
    return request.app.state.models
