"""Small estimator helpers shared by training and serving (must stay importable for joblib)."""

from __future__ import annotations

import numpy as np
from sklearn.base import BaseEstimator, RegressorMixin, clone


class ClippedRegressor(RegressorMixin, BaseEstimator):
    """Wraps a regressor and clips its predictions to a valid score range (default 0–100)."""

    def __init__(self, estimator=None, lower: float = 0.0, upper: float = 100.0):
        self.estimator = estimator
        self.lower = lower
        self.upper = upper

    def fit(self, X, y, **fit_params):
        self.estimator_ = clone(self.estimator).fit(X, y, **fit_params)
        if hasattr(self.estimator_, "n_features_in_"):
            self.n_features_in_ = self.estimator_.n_features_in_
        return self

    def predict(self, X):
        return np.clip(self.estimator_.predict(X), self.lower, self.upper)
