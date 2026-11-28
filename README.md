# Student Performance Prediction

Predicts a student's exam score and placement outcome from six academic indicators, and explains each prediction.
The project has a scikit-learn pipeline, a FastAPI backend and a React dashboard. It was built as an academic
project, *Student Performance Prediction Using Statistical Machine Learning*.

![Dashboard overview](docs/images/dashboard.png)

The aim is early support. A teacher can see which students are likely to struggle while there is still time to help.
The predictions are not grades, and the app should not be used to rank or penalise anyone.

## Results

Scored once on a held-out test set of 2,000 students, after model selection on the other 8,000:

| Task | Selected model | Test result | Baseline |
|---|---|---|---|
| Exam score (regression) | Gradient Boosting | MAE 5.67, RMSE 7.90, R² 0.720 | MAE 12.55, R² 0.00 |
| Placement (classification) | Logistic Regression | Balanced accuracy 0.872, ROC-AUC 0.939, Not Placed recall 0.897 | 0.500, 0.500, 0.000 |

Study hours is the strongest predictor of exam score, followed by assignments completed and previous score. Internet
usage is the only feature with a negative association.

In this dataset placement is exactly `exam_score >= 70`. The placement model therefore never sees `exam_score`;
with it, the model would be predicting the answer from the answer. The full write-up is in
[docs/project_report.md](docs/project_report.md).

## Features

| Page | Contents |
|---|---|
| Overview | Headline numbers, score distribution, feature importance, correlation matrix, risk breakdown, selected models |
| Predict | Form for the six inputs. Returns predicted score, risk band, placement probability and per-feature contributions |
| Dataset | All 10,000 rows with search, filtering, sorting, pagination and CSV export |
| Models | Test metrics against baselines, actual vs predicted, residuals, confusion matrix, ROC curve, cross-validation tables, permutation importance |
| Statistics | Descriptive statistics, distributions, Pearson and Spearman correlations, feature relationships, score by placement |
| About | Problem, method, stack, limitations |

Every number in the UI comes from the API. If the backend, dataset or models are missing, the page says so instead of
showing placeholder data.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Recharts, React Router
- **Backend:** Python 3.12, FastAPI, Pydantic 2, Uvicorn
- **Modelling and analysis:** scikit-learn, pandas, NumPy, Matplotlib, Seaborn, joblib

## Getting started

You need Python 3.10 or newer and Node.js 20 or newer.

```powershell
git clone https://github.com/<your-username>/student-performance-prediction.git
cd student-performance-prediction

# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate              # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Frontend
cd ..\frontend
npm install
```

### Train the models

Trained models are not committed. Generate them from `backend/` with the virtual environment active. This takes about
a minute.

```powershell
python scripts/validate_dataset.py   # checks the CSV, writes reports/validation_report.json
python scripts/run_eda.py            # exploratory analysis, saves reports/figures/eda_*.png
python scripts/train_models.py       # cross-validation, selection, test evaluation, saves models/
```

### Run

```powershell
# Terminal 1, from backend/
uvicorn app.main:app --port 8000

# Terminal 2, from frontend/
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to port 8000. Interactive API docs are at
http://127.0.0.1:8000/api/docs.

## Project structure

```
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI app, error handling, static figures
│   │   ├── config.py          paths, column names, split settings, risk thresholds
│   │   ├── ml/                validation, statistics, training, explanations, figures
│   │   ├── routes/            dataset and model endpoints
│   │   ├── schemas/           Pydantic request and response models
│   │   └── services/          dataset and model services, loaded once at startup
│   ├── notebooks/             analysis notebook, plus the original partial notebook under reference/
│   ├── scripts/               validate_dataset, run_eda, train_models, build_notebook
│   ├── tests/                 pytest suite
│   └── requirements.txt
├── data/
│   └── student_performance.csv
├── docs/
│   ├── methodology.md
│   └── project_report.md
└── frontend/
    └── src/
        ├── charts/            Recharts and SVG charts
        ├── components/        layout and UI components
        ├── pages/             one component per route
        ├── services/api.ts    typed API client
        └── types/             shared data contracts
```

## Dataset

`data/student_performance.csv` has 10,000 rows, 8 columns and no missing values.

| Column | Type | Role |
|---|---|---|
| `study_hours` | integer, 1 to 11 | feature |
| `attendance` | integer, 40 to 100 (%) | feature |
| `sleep_hours` | integer, 4 to 9 | feature |
| `internet_usage` | integer, 1 to 11 | feature |
| `assignments_completed` | integer, 0 to 20 | feature |
| `previous_score` | integer, 35 to 95 | feature |
| `exam_score` | float, 0 to 100 | regression target |
| `placement_status` | `Placed` / `Not Placed` | classification target |

There are no names or student IDs. The Dataset page shows the row number from the file and nothing else.

## Method

1. **Validate.** Check columns, types, missing values, duplicates, ranges and labels. Problems are reported and no rows
   are dropped.
2. **Split once.** 80/20, `random_state=42`, stratified on `placement_status`. Both tasks share the split.
3. **Pre-process inside the pipeline.** `StandardScaler` for the linear models sits in a `ColumnTransformer`, so it
   only ever sees training folds.
4. **Compare with 5-fold cross-validation** on the training set:
   - regression: mean baseline, linear, ridge, decision tree, random forest and gradient boosting;
   - classification: majority baseline, logistic regression, decision tree, random forest and gradient boosting,
     all class-balanced.
5. **Select** the simplest model within one standard error of the best CV score. Regression is ranked by RMSE and
   classification by balanced accuracy, so a model can't win by ignoring the Not Placed minority.
6. **Evaluate once** on the test set.
7. **Explain** with permutation importance and per-prediction contributions.

Academic risk comes from the predicted exam score: high below 60, medium from 60 to 75, low from 75. These are
starting values, set by `RISK_HIGH_BELOW` and `RISK_MEDIUM_BELOW`, and should be agreed with teachers.

Details are in [docs/methodology.md](docs/methodology.md).

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Backend, dataset and model status |
| GET | `/api/dataset/summary` | Row and column counts, missing values, duplicates, averages, placement rate |
| GET | `/api/dataset/preview` | Paginated rows. Query: `page`, `page_size` (max 200), `search`, `placement_status`, `sort_by`, `sort_order` |
| GET | `/api/dataset/export` | CSV download with the same filters |
| GET | `/api/statistics` | Descriptive statistics, correlations, histograms, relationships, outliers |
| GET | `/api/model/metrics` | Cross-validation tables and test metrics for both tasks |
| GET | `/api/model/feature-importance` | Permutation and model-based importance |
| GET | `/api/risk/overview` | Risk band counts from out-of-fold predictions |
| GET | `/api/eda/figures` | Saved figures, served under `/api/figures/` |
| POST | `/api/predict/exam-score` | Predicted score, risk band, contributions and explanation |
| POST | `/api/predict/placement` | Predicted status, probabilities, contributions and explanation |

Prediction request body:

```json
{ "study_hours": 6, "attendance": 75, "sleep_hours": 7, "internet_usage": 4, "assignments_completed": 12, "previous_score": 70 }
```

Invalid input returns `422` with a message per field. A missing dataset or untrained models return `503`.

## Configuration

All optional, read by the backend:

| Variable | Default |
|---|---|
| `STUDENT_DATA_PATH` | `data/student_performance.csv` |
| `STUDENT_MODELS_DIR` | `backend/models` |
| `STUDENT_REPORTS_DIR` | `backend/reports` |
| `RISK_HIGH_BELOW` | `60` |
| `RISK_MEDIUM_BELOW` | `75` |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` |

## Tests

```powershell
cd backend
pytest
```

The API tests need the trained models and are skipped until `train_models.py` has run.

## Limitations

- The data has no names, IDs, demographics, per-subject marks or attendance history.
- It is observational. A correlation here is not evidence that changing a habit changes a score.
- About a third of exam scores are exactly 100, so the models can't rank the top students.
- Placement is fully determined by exam score in this data, which may not hold at a real school.
- The models have never been tested on a real school's students, and no fairness audit has been possible without
  group attributes.
