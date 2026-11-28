import json
from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response

from app import config
from app.routes.deps import get_dataset
from app.services.dataset_service import DatasetService

router = APIRouter(prefix="/api", tags=["dataset"])

SortColumn = Literal["study_hours", "attendance", "sleep_hours", "internet_usage", "assignments_completed", "previous_score", "exam_score"]
Placement = Literal["Placed", "Not Placed"]


@router.get("/dataset/summary", summary="Record count, missing values, averages and placement rate")
def dataset_summary(ds: DatasetService = Depends(get_dataset)) -> dict:
    return ds.summary


@router.get("/dataset/preview", summary="Paginated, filterable, sortable dataset records")
def dataset_preview(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    search: str | None = Query(None, max_length=100, description="Case-insensitive text match against any column value"),
    placement_status: Placement | None = None,
    sort_by: SortColumn | None = None,
    sort_order: Literal["asc", "desc"] = "asc",
    ds: DatasetService = Depends(get_dataset),
) -> dict:
    return ds.page(page, page_size, search=search, placement_status=placement_status, sort_by=sort_by, sort_order=sort_order)


@router.get("/dataset/export", summary="Download the (optionally filtered) dataset as CSV", response_class=Response)
def dataset_export(
    search: str | None = Query(None, max_length=100),
    placement_status: Placement | None = None,
    sort_by: SortColumn | None = None,
    sort_order: Literal["asc", "desc"] = "asc",
    ds: DatasetService = Depends(get_dataset),
) -> Response:
    filtered = bool(search or placement_status)
    filename = "student_dataset_filtered.csv" if filtered else config.DATA_PATH.name
    csv = ds.export_csv(search=search, placement_status=placement_status, sort_by=sort_by, sort_order=sort_order)
    return Response(csv, media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.get("/statistics", summary="Descriptive statistics, correlations, distributions and insights")
def statistics(ds: DatasetService = Depends(get_dataset)) -> dict:
    return ds.statistics


@router.get("/eda/figures", summary="Saved EDA and model-evaluation figures")
def eda_figures() -> list[dict]:
    manifest = config.FIGURES_DIR / "manifest.json"
    if not manifest.exists():
        return []
    entries = json.loads(manifest.read_text(encoding="utf-8"))
    return [{**e, "url": f"/api/figures/{e['file']}"} for e in entries if (config.FIGURES_DIR / e["file"]).exists()]
