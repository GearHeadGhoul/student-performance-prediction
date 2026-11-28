"""FastAPI application exposing the dataset, statistics and trained models.

Run from the backend folder:  uvicorn app.main:app --reload --port 8000
Interactive docs:              http://127.0.0.1:8000/api/docs
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app import config
from app.ml.data import DatasetError
from app.routes import dataset, model
from app.schemas import HealthStatus
from app.services.dataset_service import DatasetService
from app.services.model_service import ModelService, ModelsNotTrainedError

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("student-performance")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.dataset = DatasetService()
    app.state.models = ModelService()
    if app.state.dataset.error:
        logger.warning("Dataset unavailable: %s", app.state.dataset.error)
    logger.info("Dataset loaded: %s · models loaded: %s", app.state.dataset.loaded, app.state.models.loaded)
    yield


app = FastAPI(
    title="Student Performance Prediction API",
    description="Statistical machine learning API for exam-score and placement prediction (academic prototype).",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@app.exception_handler(DatasetError)
async def dataset_error(_: Request, exc: DatasetError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(ModelsNotTrainedError)
async def models_error(_: Request, exc: ModelsNotTrainedError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def unexpected_error(_: Request, exc: Exception) -> JSONResponse:
    # Log the details server-side; never leak paths or stack traces to clients.
    logger.exception("Unhandled error", exc_info=exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


@app.get("/api/health", response_model=HealthStatus, tags=["health"], summary="Backend health")
def health(request: Request) -> dict:
    ds_ok = request.app.state.dataset.loaded
    models_ok = request.app.state.models.loaded
    return {"status": "ok" if ds_ok and models_ok else "degraded", "dataset_loaded": ds_ok, "models_loaded": models_ok}


app.include_router(dataset.router)
app.include_router(model.router)

config.FIGURES_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/figures", StaticFiles(directory=config.FIGURES_DIR), name="figures")
