# Project report: Student Performance Prediction Using Statistical Machine Learning

All figures in this report were produced by the project's scripts on `data/student_performance.csv`
(`scripts/validate_dataset.py`, `scripts/run_eda.py`, `scripts/train_models.py`). Re-running them reproduces the
numbers (`random_state = 42`). The methodology is described in [methodology.md](methodology.md).

## 1. Objective

Estimate a student's **exam score** (regression) and **placement status** (classification) from six academic
indicators, so that educators can identify students who may need support earlier. The predictions are
decision-support signals, not assessments.

## 2. Dataset

| Property | Value |
|---|---|
| Records | 10,000 |
| Columns | 8 (6 features, 2 targets) |
| Missing values | 0 |
| Fully duplicated rows | 0 |
| Validation | all 20 checks passed (`reports/validation_report.json`) |

| Column | Min | Max | Mean | Std |
|---|---|---|---|---|
| study_hours | 1 | 11 | 5.99 | 3.16 |
| attendance | 40 | 100 | 69.89 | 17.62 |
| sleep_hours | 4 | 9 | 6.50 | 1.71 |
| internet_usage | 1 | 11 | 6.06 | 3.14 |
| assignments_completed | 0 | 20 | 9.99 | 6.03 |
| previous_score | 35 | 95 | 64.91 | 17.50 |
| exam_score | 26.67 | 100 | 86.70 | 15.06 |

All six features are stored as whole numbers. The prediction form's input ranges match the observed ranges, so the
models are never asked to extrapolate.

**Targets.**

- `exam_score`: median 92.12 and skewness −1.01. **3,520 records (35.2 %) are exactly 100**, so the scale is capped.
- `placement_status`: 8,356 Placed (83.56 %) and 1,644 Not Placed (16.44 %). The classes are imbalanced.

These values match the reference figures in the project brief: mean exam score ≈ 86.70, mean attendance ≈ 69.88,
and the same placement counts.

## 3. Exploratory findings

### 3.1 Correlation with exam score

| Feature | Pearson r (computed) | Reference (brief) |
|---|---|---|
| study_hours | +0.563 | +0.563 |
| assignments_completed | +0.388 | +0.388 |
| previous_score | +0.319 | +0.319 |
| attendance | +0.223 | +0.223 |
| sleep_hours | +0.145 | +0.145 |
| internet_usage | −0.152 | −0.152 |

The six features are almost uncorrelated with each other (every pairwise |r| < 0.03), so there is no
multicollinearity, and each feature's association with the score is effectively independent of the others.

### 3.2 Placement depends entirely on exam score

Every student with an exam score of 70 or more is Placed, and every student below 70 is Not Placed:

| Group | Exam score range | Mean |
|---|---|---|
| Not Placed | 26.67 – 69.99 | 59.8 |
| Placed | 70.02 – 100 | 92.0 |

This has two consequences:

1. `exam_score` must not be an input to the placement model. With it, the model would be trivially perfect (target
   leakage).
2. Using only the six features, the placement model is in effect predicting whether the exam score will cross 70.
   Its accuracy is therefore limited by how well exam score can be predicted.

### 3.3 Other observations

- Students with attendance ≥ 80 % (34.3 % of students) average 90.7, against 84.6 for the rest.
- The IQR rule flags 62 low exam scores (below 41.8) and no feature values. The flagged values are plausible and are
  kept.
- All relationships are observational. They do not show that changing a habit would change a score.

Figures: `backend/reports/figures/eda_*.png` (also shown on the Statistical Insights page).

## 4. Task A: Exam score regression

### 4.1 Cross-validated comparison (training set, 8,000 rows, 5 folds)

| Model | CV MAE | CV RMSE (± sd) | CV R² |
|---|---|---|---|
| Baseline (mean) | 12.64 | 15.09 ± 0.33 | 0.000 |
| Linear Regression | 6.13 | 8.29 ± 0.10 | 0.698 |
| Ridge Regression | 6.13 | 8.29 ± 0.10 | 0.698 |
| Decision Tree | 7.10 | 9.79 ± 0.13 | 0.578 |
| Random Forest | 5.86 | 8.13 ± 0.12 | 0.709 |
| **Gradient Boosting** | **5.68** | **7.88 ± 0.08** | **0.727** |

**Selected: Gradient Boosting.** It had the lowest mean CV RMSE, and no simpler model came within one standard error
of it.

### 4.2 Held-out test set (2,000 rows, evaluated once)

| Metric | Gradient Boosting | Mean baseline |
|---|---|---|
| MAE | **5.67** | 12.55 |
| RMSE | **7.90** | 14.93 |
| R² | **0.720** | 0.000 |

The test scores are close to the CV estimates, so there is no sign of overfitting to the training data. On average
the prediction is within about 5.7 points of the actual score, and the model explains about 72 % of the variance.

Linear regression is only slightly behind (R² 0.70). Most of the signal is therefore additive. The small gain from
boosting probably comes from handling the 100-point ceiling, which a straight line cannot follow.

### 4.3 Feature importance (permutation, test set, 20 repeats)

| Feature | Mean drop in R² |
|---|---|
| study_hours | 0.738 |
| assignments_completed | 0.339 |
| previous_score | 0.229 |
| attendance | 0.134 |
| internet_usage | 0.068 |
| sleep_hours | 0.056 |

The ranking matches the correlation analysis. Importance measures how much the model relies on a feature, not a
causal effect.

## 5. Task B: Placement classification

### 5.1 Cross-validated comparison (stratified, 5 folds)

| Model | Accuracy | Balanced acc. (± sd) | ROC-AUC | Recall (Not Placed) |
|---|---|---|---|---|
| Baseline (majority) | 0.836 | 0.500 ± 0.000 | 0.500 | 0.000 |
| **Logistic Regression** | 0.862 | **0.875 ± 0.007** | **0.947** | **0.894** |
| Decision Tree | 0.805 | 0.826 ± 0.008 | 0.894 | 0.859 |
| Random Forest | 0.886 | 0.844 ± 0.009 | 0.940 | 0.783 |
| Gradient Boosting | 0.870 | 0.864 ± 0.011 | 0.941 | 0.856 |

All models use `class_weight="balanced"`. **Selected: Logistic Regression.** It had the best balanced accuracy and is
also the simplest model.

Random Forest has higher plain accuracy (0.886), but it gets there by missing more Not Placed students (recall
0.78). This is why plain accuracy was not used for selection. The majority-class baseline already scores 0.836
accuracy while finding no Not Placed students at all.

### 5.2 Held-out test set

| Metric | Logistic Regression | Majority baseline |
|---|---|---|
| Accuracy | 0.855 | 0.836 |
| Balanced accuracy | **0.872** | 0.500 |
| ROC-AUC | **0.939** | 0.500 |
| Precision (Placed) | 0.977 | 0.836 |
| Recall (Placed) | 0.847 | 1.000 |
| F1 (Placed) | 0.907 | 0.910 |
| **Recall (Not Placed)** | **0.897** | 0.000 |
| Precision (Not Placed) | 0.535 | n/a |

Confusion matrix (rows = actual, columns = predicted):

| | Pred. Not Placed | Pred. Placed |
|---|---|---|
| **Not Placed** (329) | 295 | 34 |
| **Placed** (1,671) | 256 | 1,415 |

The model finds **295 of the 329 Not Placed students (89.7 %)**. In exchange it flags 256 students who were in fact
placed, so about half of the "Not Placed" flags are false alarms.

For early-support screening this trade-off is deliberate: missing a student who needs help costs more than an extra
check-in. A different balance can be chosen by changing the decision threshold (currently 0.5).

### 5.3 Feature importance (permutation, mean drop in ROC-AUC)

study_hours 0.212 · assignments_completed 0.085 · previous_score 0.062 · attendance 0.046 · internet_usage 0.018 ·
sleep_hours 0.013. The standardised logistic coefficients have the same signs as the correlations, with internet
usage the only negative one (−0.71).

## 6. Academic risk overview

Risk bands come from the predicted exam score: High < 60, Medium 60–75, Low ≥ 75. Each record is scored by a model
that did not see it during training (5-fold out-of-fold predictions).

| Band | Predicted (out-of-fold) | Actual exam score in band |
|---|---|---|
| Low Risk | 8,100 (81.0 %) | 7,742 |
| Medium Risk | 1,501 (15.0 %) | 1,584 |
| High Risk | 399 (4.0 %) | 674 |

The model flags fewer High Risk students than the actual scores would place there. Like any least-squares model, it
pulls extreme predictions towards the mean. If catching low scorers is the priority, the High Risk threshold should
be calibrated with educators, for example by raising it, rather than read as a fixed standard.

## 7. Example prediction

The example input was study_hours 6, attendance 75, sleep_hours 7, internet_usage 4, assignments_completed 12 and
previous_score 70. Compared with the median student, its lower internet use (+2.2 points) and extra assignments
(+1.7 points) were the main contributions.

- **Exam-score model:** predicted 98.5 (Low Risk).
- **Placement model:** P(Placed) = 0.986, so Placed.

## 8. Limitations

- **Ceiling effect:** 35 % of exam scores are exactly 100, which limits how well any model can rank the top
  students. A censored (Tobit-style) model would treat the cap explicitly.
- **Deterministic placement rule:** placement equals exam score ≥ 70 in this data. The placement model therefore adds
  little beyond the exam-score model, and the rule may not hold in other institutions.
- **Data scope:** there are no identities, demographics, subject-level marks or attendance history. The data are
  observational, so associations are not causal.
- **Unexplained variance:** about 28 % of exam-score variance is not explained by the six features.
- **Generalisation:** the models have not been validated on any real institution's students, and no fairness audit
  has been possible without group attributes.

## 9. Conclusion

The six academic indicators predict exam score with MAE ≈ 5.7 points (R² 0.72) and identify about 90 % of Not Placed
students. Study hours is the strongest and most consistent predictor, followed by assignments completed and previous
score. Internet usage is the only negative association.

The results support using the models as an early-warning aid, with educators setting the risk thresholds, but not as
an assessment.
