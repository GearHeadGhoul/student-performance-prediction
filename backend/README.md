# Backend

FastAPI service, ML pipeline and analysis scripts. See the project [README](../README.md) for full instructions.

```powershell
python -m venv .venv; .venv\Scripts\activate; pip install -r requirements.txt
python scripts/validate_dataset.py      # validate data/student_performance.csv
python scripts/run_eda.py               # EDA + figures in reports/figures/
python scripts/train_models.py          # train, compare, evaluate, save models/
uvicorn app.main:app --reload --port 8000
pytest
```

Environment variables (optional): `STUDENT_DATA_PATH`, `STUDENT_MODELS_DIR`, `STUDENT_REPORTS_DIR`,
`RISK_HIGH_BELOW` (default 60), `RISK_MEDIUM_BELOW` (default 75), `CORS_ORIGINS`.
