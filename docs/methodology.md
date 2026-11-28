# Methodology

A concise description of the statistical and machine-learning workflow. Code references are relative to `backend/`.

## 1. Data and validation (`app/ml/data.py`, `scripts/validate_dataset.py`)

The single source of data is `data/student_performance.csv`. Validation checks that:

- the file exists and has exactly the 8 expected columns;
- the seven numerical columns have numeric dtypes, and `assignments_completed` holds whole numbers;
- there are no missing values;
- every numerical value is physically plausible (hours within 0–24, percentages and scores within 0–100);
- `placement_status` only contains `Placed` and `Not Placed`.

It also reports how many values fall outside the prediction-form ranges, and reports duplicate rows.

**Duplicates are reported, not removed.** The measurements are rounded, so two different students can share identical
values; deleting them would silently change the data. Validation never drops records. Blocking failures stop training
instead.

## 2. Exploratory analysis (`scripts/run_eda.py`, `app/ml/statistics.py`)

This adapts the partial notebook's methodology (target distribution, correlation heatmap, feature scatter plots, box
plots) to the real CSV and drops its synthetic-data generation. Steps: inspect records, info and dtypes; descriptive
statistics; the `exam_score` and `placement_status` distributions; the Pearson correlation matrix; scatter plots with
least-squares lines for study hours, attendance, assignments and previous score against exam score; exam score by
placement status; IQR outlier screening (flagged values are kept); and interpretation.

The correlations are recomputed on every run. The values quoted in the project brief are only used to sanity-check the
output. Insight sentences on the dashboard are generated from the computed statistics, so they cannot contradict the
data.

Correlations describe association only. Unmeasured factors (motivation, course difficulty, socio-economic context)
could drive both a feature and the exam score.

## 3. Problem framing

| Task | Target | Inputs | Type |
|---|---|---|---|
| A | `exam_score` | the six academic features | regression |
| B | `placement_status` (Placed = 1) | the same six features | binary classification |

The two models are trained separately. `exam_score` is excluded from Task B because it almost determines placement:
including it would be **target leakage** and would inflate evaluation scores. `placement_status` is excluded from Task A.

## 4. Splitting and pre-processing (`app/ml/training.py`)

- One 80/20 split with `random_state=42`, **stratified on placement_status**, shared by both tasks. The test set is
  used exactly once, after model selection.
- Pre-processing lives inside a scikit-learn `Pipeline` with a `ColumnTransformer`. Linear models get `StandardScaler`;
  tree models get the raw features (scaling does not affect them). Because the scaler sits inside the pipeline, it is
  fitted only on the training folds and never sees validation or test data.
- Features stay numerical. No label encoding is applied to inputs. The classification target is encoded as
  Placed = 1, Not Placed = 0.

## 5. Model comparison and selection

All candidates are evaluated with 5-fold cross-validation on the training set only (`KFold` for regression,
`StratifiedKFold` for classification, both shuffled with `random_state=42`).

- **Regression:** mean baseline, Linear Regression, Ridge, Decision Tree, Random Forest, Gradient Boosting. Each is
  wrapped in `ClippedRegressor`, so predictions stay within 0–100. Metrics: MAE (average absolute error, in points),
  RMSE (penalises large errors more), and R² (share of variance explained; 0 = no better than predicting the mean).
- **Classification:** majority-class baseline, Logistic Regression, Decision Tree, Random Forest, and histogram Gradient
  Boosting. All use `class_weight="balanced"` to counter the roughly 84/16 imbalance. Metrics: accuracy, balanced
  accuracy, precision, recall, F1, ROC-AUC, and recall for the **Not Placed** class.

**Selection rule (one-standard-error):** find the best mean CV score, then choose the *simplest* model whose score is
within one standard error of it. This avoids picking a complex model for a difference that is within noise. Regression
uses RMSE. Classification uses **balanced accuracy** (the mean of the per-class recalls), so a model cannot win by
ignoring the Not Placed students that academic support is meant to reach.

## 6. Final evaluation

The selected pipeline is refitted on the full training set and evaluated once on the held-out test set. Results are
reported next to the baseline. The regression outputs are an actual-vs-predicted plot, residual plots and a residual
histogram. The classification outputs are a confusion matrix, a per-class report and a ROC curve.

## 7. Interpretation

- **Permutation importance** on the test set (20 repeats): the drop in R² (regression) or ROC-AUC (classification)
  when a feature is shuffled. This measures how much the model relies on a feature. It is not a causal effect.
- **Model-based importance:** standardised coefficients for linear models, impurity importance for trees.
- **Per-prediction contributions:** each input is replaced by the training-set median, and the change in the predicted
  score (or placement probability) is recorded. This is exact for linear models and a local approximation for trees.
  The explanation text names the largest contributions and never claims causation.

## 8. Academic risk categories

Risk comes from the predicted exam score: **High** < 60 ≤ **Medium** < 75 ≤ **Low**. The thresholds are configurable
(`RISK_HIGH_BELOW`, `RISK_MEDIUM_BELOW`) and are initial project definitions, not validated institutional standards.
The dataset-wide risk overview uses 5-fold **out-of-fold** predictions, so every record is scored by a model that did
not train on it. The categories are meant to prompt early support, not to label students.

## 9. Persistence and serving

`scripts/train_models.py` saves the fitted pipelines (pre-processing and estimator together) with joblib, along with a
JSON metadata file containing the metrics, comparison tables, importances and reference values. The FastAPI backend
loads them once at startup and never retrains. Inputs are validated by Pydantic using the observed data ranges, so the
model is not asked to extrapolate.
