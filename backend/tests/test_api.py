"""API tests against the real dataset and trained artifacts (skipped until both exist)."""

import pytest
from fastapi.testclient import TestClient

from app import config
from app.main import app

ready = config.DATA_PATH.exists() and config.METADATA_PATH.exists()
pytestmark = pytest.mark.skipif(not ready, reason="Needs data/student_performance.csv and trained models")

STUDENT = {"study_hours": 6, "attendance": 75, "sleep_hours": 7, "internet_usage": 4, "assignments_completed": 12, "previous_score": 70}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok", "dataset_loaded": True, "models_loaded": True}


def test_summary_matches_csv(client):
    import pandas as pd

    df = pd.read_csv(config.DATA_PATH)
    s = client.get("/api/dataset/summary").json()
    assert s["n_records"] == len(df)
    assert s["n_columns"] == df.shape[1]
    assert s["avg_exam_score"] == pytest.approx(df["exam_score"].mean(), abs=1e-3)
    assert s["placement_counts"]["Placed"] == int((df["placement_status"] == "Placed").sum())


def test_preview_filter_and_sort(client):
    page = client.get("/api/dataset/preview", params={"placement_status": "Not Placed", "sort_by": "exam_score", "sort_order": "desc", "page_size": 50}).json()
    scores = [r["exam_score"] for r in page["rows"]]
    assert all(r["placement_status"] == "Not Placed" for r in page["rows"])
    assert scores == sorted(scores, reverse=True)


def test_preview_rejects_unknown_sort_column(client):
    assert client.get("/api/dataset/preview", params={"sort_by": "row_index"}).status_code == 422


def test_export_returns_csv(client):
    r = client.get("/api/dataset/export", params={"placement_status": "Placed"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert r.text.splitlines()[0] == ",".join(config.EXPECTED_COLUMNS)


def test_statistics_recomputed_from_data(client):
    import pandas as pd

    df = pd.read_csv(config.DATA_PATH)
    stats = client.get("/api/statistics").json()
    corr = {t["feature"]: t["pearson"] for t in stats["target_correlations"]}
    assert corr["study_hours"] == pytest.approx(df["study_hours"].corr(df["exam_score"]), abs=1e-3)


def test_exam_prediction_in_range(client):
    r = client.post("/api/predict/exam-score", json=STUDENT).json()
    assert 0 <= r["predicted_exam_score"] <= 100
    assert r["risk_category"] in {"Low Risk", "Medium Risk", "High Risk"}
    assert {c["feature"] for c in r["contributions"]} == set(config.FEATURES)


def test_placement_prediction_probabilities(client):
    r = client.post("/api/predict/placement", json=STUDENT).json()
    assert r["probability_placed"] + r["probability_not_placed"] == pytest.approx(1, abs=1e-3)
    assert r["predicted_status"] in {"Placed", "Not Placed"}


@pytest.mark.parametrize("bad", [{**STUDENT, "attendance": 101}, {**STUDENT, "assignments_completed": 2.5}, {**STUDENT, "exam_score": 90}, {"study_hours": 5}])
def test_prediction_validation(client, bad):
    assert client.post("/api/predict/exam-score", json=bad).status_code == 422


def test_placement_model_does_not_use_exam_score():
    import joblib

    model = joblib.load(config.PLACEMENT_MODEL_PATH)
    assert list(model.feature_names_in_) == config.FEATURES
