"""Build notebooks/student_performance_analysis.ipynb.

The notebook adapts notebooks/reference/partial_implementation.ipynb (preprocessing + EDA) to the real dataset:
- the simulated-data step is removed; data comes only from data/student_performance.csv;
- LabelEncoder on features is removed (all six inputs are already numeric); only the
  placement target is encoded;
- scaling is moved inside a Pipeline and fitted after the train/test split (the original fitted
  the scaler on the whole dataset, which leaks test information);
- the "Internet Access" box plot becomes exam score by placement status, since the real data
  has internet_usage hours rather than a Yes/No access column.

Run from backend/:  python scripts/build_notebook.py [--execute]
"""

import sys

import nbformat as nbf

import _bootstrap  # noqa: F401  (sys.path + utf-8 stdout)
from app import config

md = nbf.v4.new_markdown_cell
code = nbf.v4.new_code_cell

cells = [
    md(
        "# Student performance prediction: preprocessing, EDA and modelling\n\n"
        "Adapted from [`reference/partial_implementation.ipynb`](reference/partial_implementation.ipynb) to the supplied dataset "
        "`student_performance.csv`.\n\n"
        "**Changes from the partial notebook**\n\n"
        "| Partial notebook | This notebook | Why |\n"
        "|---|---|---|\n"
        "| 500 simulated rows from `np.random` | the real 10,000-row CSV | results must describe real data |\n"
        "| `LabelEncoder` on input columns | no encoding of inputs | all six features are already numeric |\n"
        "| `StandardScaler` fitted on all rows before splitting | scaler inside a `Pipeline`, fitted on training folds only | fitting on all rows leaks test information |\n"
        "| Internet access (Yes/No) box plot | exam score by placement status | the real data records internet *hours*, not access |\n"
        "| no models | regression + classification with CV and a held-out test set | project objective |\n\n"
        "The full pipeline used by the web application lives in `backend/app/ml/`; this notebook is a readable walk-through."
    ),
    code(
        "import sys, pathlib\n"
        "ROOT = pathlib.Path.cwd()\n"
        "if ROOT.name == 'notebooks':\n"
        "    ROOT = ROOT.parent\n"
        "sys.path.insert(0, str(ROOT))\n\n"
        "import numpy as np\n"
        "import pandas as pd\n"
        "import matplotlib.pyplot as plt\n"
        "import seaborn as sns\n"
        "from sklearn.model_selection import train_test_split, cross_validate, KFold, StratifiedKFold\n"
        "from sklearn.pipeline import Pipeline\n"
        "from sklearn.preprocessing import StandardScaler\n"
        "from sklearn.linear_model import LinearRegression, LogisticRegression\n"
        "from sklearn.ensemble import GradientBoostingRegressor\n"
        "from sklearn.metrics import (mean_absolute_error, mean_squared_error, r2_score, accuracy_score,\n"
        "                             balanced_accuracy_score, roc_auc_score, confusion_matrix, classification_report)\n\n"
        "from app import config\n"
        "from app.ml.data import load_dataset, encode_placement\n\n"
        "sns.set_style('whitegrid')\n"
        "pd.set_option('display.width', 140)\n"
        "print('Libraries imported')"
    ),
    md("## Step 1: Data collection\nLoad and validate the supplied CSV. `load_dataset` stops with an error if a blocking check fails; nothing is generated or substituted."),
    code(
        "df = load_dataset(config.DATA_PATH)\n"
        "print(df.shape)\n"
        "df.head()"
    ),
    code("df.info()"),
    code("df.describe().T.round(3)"),
    code(
        "print('Missing values per column:')\n"
        "print(df.isna().sum())\n"
        "print('\\nFully duplicated rows:', df.duplicated().sum())"
    ),
    md("## Step 2: Preprocessing\nFeatures and targets are separated. Only the classification target is encoded (Placed = 1). `exam_score` is **not** a placement input: it almost determines placement (see Step 3.4), so including it would be target leakage."),
    code(
        "X = df[config.FEATURES]\n"
        "y_reg = df[config.REGRESSION_TARGET]\n"
        "y_clf = encode_placement(df[config.CLASSIFICATION_TARGET])\n\n"
        "X_train, X_test, yr_train, yr_test, yc_train, yc_test = train_test_split(\n"
        "    X, y_reg, y_clf, test_size=config.TEST_SIZE, random_state=config.RANDOM_STATE, stratify=y_clf)\n"
        "print(f'train {len(X_train)} / test {len(X_test)}')\n"
        "print('Placed share  train %.4f  test %.4f' % (yc_train.mean(), yc_test.mean()))"
    ),
    md("## Step 3: Exploratory data analysis\n### 3.1 Target distributions"),
    code(
        "fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))\n"
        "sns.histplot(df['exam_score'], bins=30, kde=True, color='#3b6fd8', ax=axes[0])\n"
        "axes[0].set(title='Distribution of exam score', xlabel='Exam score', ylabel='Students')\n"
        "sns.countplot(x='placement_status', data=df, order=['Placed', 'Not Placed'], hue='placement_status', legend=False, palette=['#16a34a', '#dc2626'], ax=axes[1])\n"
        "axes[1].set(title='Placement status', xlabel='', ylabel='Students')\n"
        "plt.tight_layout(); plt.show()\n\n"
        "print('mean %.2f  median %.2f  skew %.2f' % (df.exam_score.mean(), df.exam_score.median(), df.exam_score.skew()))\n"
        "print('scores at exactly 100:', (df.exam_score == 100).sum())\n"
        "print(df.placement_status.value_counts())"
    ),
    md("### 3.2 Correlation analysis"),
    code(
        "corr = df.drop(columns='placement_status').corr()\n"
        "plt.figure(figsize=(9, 7))\n"
        "sns.heatmap(corr, annot=True, fmt='.2f', cmap='coolwarm', vmin=-1, vmax=1)\n"
        "plt.title('Pearson correlation matrix'); plt.show()\n\n"
        "corr['exam_score'].drop('exam_score').sort_values(ascending=False).round(3)"
    ),
    md("### 3.3 Feature relationships with exam score"),
    code(
        "fig, axes = plt.subplots(2, 2, figsize=(12, 9))\n"
        "for ax, col in zip(axes.ravel(), ['study_hours', 'attendance', 'assignments_completed', 'previous_score']):\n"
        "    sns.regplot(x=col, y='exam_score', data=df.sample(1500, random_state=0), ax=ax,\n"
        "                scatter_kws={'alpha': 0.25, 's': 12}, line_kws={'color': '#dc2626'})\n"
        "    ax.set_title(f'{col} vs exam score  (r = {df[col].corr(df.exam_score):.2f})')\n"
        "plt.tight_layout(); plt.show()"
    ),
    md("### 3.4 Exam score by placement status\nThe two groups do not overlap: every student with an exam score of 70 or more is Placed. This is why `exam_score` must not be used to predict placement."),
    code(
        "plt.figure(figsize=(7, 5))\n"
        "sns.boxplot(x='placement_status', y='exam_score', data=df, order=['Placed', 'Not Placed'])\n"
        "plt.title('Exam score by placement status'); plt.show()\n\n"
        "print(df.groupby('placement_status').exam_score.describe().round(2))\n"
        "print('Placed == (exam_score >= 70):', ((df.exam_score >= 70) == (df.placement_status == 'Placed')).mean())"
    ),
    md("### 3.5 Outlier screening (1.5 × IQR)\nFlagged values are reported, not removed: they lie within plausible ranges."),
    code(
        "q1, q3 = df[config.NUMERIC_COLUMNS].quantile(0.25), df[config.NUMERIC_COLUMNS].quantile(0.75)\n"
        "iqr = q3 - q1\n"
        "((df[config.NUMERIC_COLUMNS] < q1 - 1.5 * iqr) | (df[config.NUMERIC_COLUMNS] > q3 + 1.5 * iqr)).sum()"
    ),
    md("## Step 4: Modelling (Task A: exam score regression)\nModels are compared with 5-fold CV on the training set only. The scaler sits inside the pipeline. This is a condensed version of `app/ml/training.py`, which also compares Ridge, Decision Tree and Random Forest."),
    code(
        "kf = KFold(config.CV_FOLDS, shuffle=True, random_state=config.RANDOM_STATE)\n"
        "reg_models = {\n"
        "    'Linear Regression': Pipeline([('scale', StandardScaler()), ('model', LinearRegression())]),\n"
        "    # same hyperparameters as app/ml/training.py\n"
        "    'Gradient Boosting': GradientBoostingRegressor(n_estimators=300, learning_rate=0.05, max_depth=3,\n"
        "                                                   subsample=0.8, random_state=config.RANDOM_STATE),\n"
        "}\n"
        "rows = []\n"
        "for name, model in reg_models.items():\n"
        "    cv = cross_validate(model, X_train, yr_train, cv=kf, scoring=('neg_root_mean_squared_error', 'r2'))\n"
        "    rows.append({'model': name, 'cv_rmse': -cv['test_neg_root_mean_squared_error'].mean(), 'cv_r2': cv['test_r2'].mean()})\n"
        "pd.DataFrame(rows).round(3)"
    ),
    code(
        "reg = reg_models['Gradient Boosting'].fit(X_train, yr_train)\n"
        "pred = np.clip(reg.predict(X_test), 0, 100)\n"
        "print('Test MAE  %.3f' % mean_absolute_error(yr_test, pred))\n"
        "print('Test RMSE %.3f' % mean_squared_error(yr_test, pred) ** 0.5)\n"
        "print('Test R²   %.3f' % r2_score(yr_test, pred))\n\n"
        "plt.figure(figsize=(6, 6))\n"
        "plt.scatter(yr_test, pred, alpha=0.3, s=10)\n"
        "plt.plot([20, 100], [20, 100], 'r--')\n"
        "plt.xlabel('Actual exam score'); plt.ylabel('Predicted'); plt.title('Actual vs predicted (test set)'); plt.show()"
    ),
    md("## Step 5: Modelling (Task B: placement classification)\nClasses are imbalanced (~84 / 16), so models use `class_weight='balanced'` and are judged on balanced accuracy and Not Placed recall, not plain accuracy."),
    code(
        "skf = StratifiedKFold(config.CV_FOLDS, shuffle=True, random_state=config.RANDOM_STATE)\n"
        "clf = Pipeline([('scale', StandardScaler()), ('model', LogisticRegression(class_weight='balanced', max_iter=1000))])\n"
        "cv = cross_validate(clf, X_train, yc_train, cv=skf, scoring=('balanced_accuracy', 'roc_auc'))\n"
        "print('CV balanced accuracy %.3f  ROC-AUC %.3f' % (cv['test_balanced_accuracy'].mean(), cv['test_roc_auc'].mean()))\n\n"
        "clf.fit(X_train, yc_train)\n"
        "proba = clf.predict_proba(X_test)[:, 1]\n"
        "yhat = (proba >= 0.5).astype(int)\n"
        "print('Test accuracy %.3f  balanced %.3f  ROC-AUC %.3f' % (accuracy_score(yc_test, yhat), balanced_accuracy_score(yc_test, yhat), roc_auc_score(yc_test, proba)))\n"
        "print(confusion_matrix(yc_test, yhat))\n"
        "print(classification_report(yc_test, yhat, target_names=config.PLACEMENT_LABELS))"
    ),
    md(
        "## Step 6: Interpretation and limitations\n\n"
        "- Study hours has the strongest association with exam score, followed by assignments completed and previous score. Internet usage is the only negative association.\n"
        "- These are observational correlations: they do not show that changing a habit would change a score.\n"
        "- About a third of exam scores are capped at 100, which limits how well any model can rank the top students.\n"
        "- Placement is fully determined by exam score ≥ 70 in this dataset, so the placement model is in effect predicting whether the exam score will cross 70.\n"
        "- The trained models served by the web application are produced by `scripts/train_models.py`; see `docs/project_report.md` for the full results."
    ),
]

nb = nbf.v4.new_notebook(cells=cells, metadata={"kernelspec": {"name": "python3", "display_name": "Python 3", "language": "python"}})
out = config.BACKEND_DIR / "notebooks" / "student_performance_analysis.ipynb"
out.parent.mkdir(exist_ok=True)

if "--execute" in sys.argv:
    from nbclient import NotebookClient

    NotebookClient(nb, timeout=600, kernel_name="python3", resources={"metadata": {"path": str(out.parent)}}).execute()

nbf.write(nb, out)
print(f"Wrote {out}")
