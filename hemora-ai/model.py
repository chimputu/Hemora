"""
ML model training, comparison, persistence, and prediction for HEMORA AI forecasting.

Uses a chronological (time-based) 80/20 train/test split to prevent future data
leakage, compares RandomForestRegressor vs GradientBoostingRegressor by test RMSE,
persists the winning artifact with joblib, and projects demand dynamically from
today's date across the requested lead_time_days window.
"""
from datetime import date, datetime, timedelta, timezone
import os
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from data import (
    BLOOD_GROUPS,
    date_to_features,
    get_dataset_path,
    load_dataset,
    prepare_features,
    prepare_prediction_features,
)

ARTIFACT_PATH = os.path.join(os.path.dirname(__file__), "model_artifact.joblib")

# Global model state
model = None
metrics = None
feature_names = None


def _get_dataset_meta() -> dict:
    """Return mtime and byte size of dataset.csv for artifact staleness checks."""
    stat = os.stat(get_dataset_path())
    return {"mtime": stat.st_mtime, "size": stat.st_size}


def _sort_chronologically(df: pd.DataFrame) -> pd.DataFrame:
    """Sort dataset rows chronologically to prevent future data leakage."""
    df = df.copy()
    if "date" in df.columns:
        df["_sort_date"] = pd.to_datetime(df["date"])
        sort_cols = ["_sort_date"]
        if "week_number" in df.columns:
            sort_cols.append("week_number")
        df = df.sort_values(by=sort_cols, kind="mergesort").drop(columns=["_sort_date"])
    elif "week_number" in df.columns:
        df = df.sort_values(by=["week_number"], kind="mergesort")
    return df.reset_index(drop=True)


def _save_artifact(trained_model, model_metrics: dict, feat_names: list) -> None:
    """Persist trained model, metrics, and dataset metadata via joblib."""
    payload = {
        "model": trained_model,
        "metrics": model_metrics,
        "feature_names": feat_names,
        "dataset_meta": _get_dataset_meta(),
    }
    joblib.dump(payload, ARTIFACT_PATH)


def load_artifact() -> bool:
    """
    Load persisted model artifact if it exists and matches the current dataset.
    Returns True if a valid artifact was loaded, False otherwise.
    """
    global model, metrics, feature_names

    if not os.path.exists(ARTIFACT_PATH):
        return False

    try:
        payload = joblib.load(ARTIFACT_PATH)
        current_meta = _get_dataset_meta()
        saved_meta = payload.get("dataset_meta")
        if saved_meta != current_meta:
            print("Dataset changed since artifact was saved; retraining required.")
            return False

        if payload.get("model") is None or payload.get("metrics") is None:
            return False

        model = payload["model"]
        metrics = payload["metrics"]
        feature_names = payload.get("feature_names")
        print(
            f"Loaded cached {metrics.get('model_type', 'model')} artifact "
            f"(RMSE={metrics.get('rmse')}, R2={metrics.get('r2')})."
        )
        return True
    except Exception as exc:
        print(f"Failed to load cached artifact ({exc}); retraining.")
        return False


def train_model() -> tuple:
    """
    Train and compare RandomForestRegressor and GradientBoostingRegressor using a
    chronological 80/20 split. Select the winner by lowest test RMSE and persist
    it to model_artifact.joblib.
    """
    global model, metrics, feature_names

    print("Loading dataset...")
    df = _sort_chronologically(load_dataset())

    print("Preparing features...")
    X, y, feature_names = prepare_features(df)

    # Chronological 80/20 split (first 80% past -> train, last 20% future -> test)
    split_idx = int(len(X) * 0.8)
    X_train, X_test = X[:split_idx], X[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]

    candidates = {
        "RandomForestRegressor": RandomForestRegressor(
            n_estimators=100,
            max_depth=10,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
        "GradientBoostingRegressor": GradientBoostingRegressor(
            n_estimators=100,
            max_depth=4,
            learning_rate=0.05,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
        ),
    }

    comparison = {}
    best_name = None
    best_model = None
    best_rmse = float("inf")

    for name, candidate in candidates.items():
        print(f"Training {name}...")
        candidate.fit(X_train, y_train)
        y_pred = candidate.predict(X_test)

        mae = float(mean_absolute_error(y_test, y_pred))
        rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
        r2 = float(r2_score(y_test, y_pred))

        comparison[name] = {
            "mae": round(mae, 4),
            "rmse": round(rmse, 4),
            "r2": round(r2, 4),
            "selected": False,
        }

        if rmse < best_rmse:
            best_rmse = rmse
            best_name = name
            best_model = candidate

    comparison[best_name]["selected"] = True
    model = best_model

    importances = {}
    if hasattr(model, "feature_importances_") and feature_names:
        importances = {
            feat: round(float(imp), 4)
            for feat, imp in zip(feature_names, model.feature_importances_)
        }

    winner_stats = comparison[best_name]
    metrics = {
        "model_type": best_name,
        "mae": winner_stats["mae"],
        "rmse": winner_stats["rmse"],
        "r2": winner_stats["r2"],
        "split_strategy": "chronological_80_20",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "training_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "comparison": comparison,
        "feature_importances": importances,
    }

    _save_artifact(model, metrics, feature_names)

    print(f"Selected {best_name} (RMSE={metrics['rmse']}, MAE={metrics['mae']}, R2={metrics['r2']})")
    return model, metrics


def retrain_model() -> tuple:
    """Force fresh model training and overwrite the persisted artifact."""
    return train_model()


def get_model_type() -> str:
    """Return the active model class name."""
    if metrics is None:
        return "unknown"
    return metrics.get("model_type", "unknown")


def predict_demand(
    blood_group: str,
    lead_time_days: int = 7,
    component: Optional[str] = None,
    start_date: Optional[date] = None,
) -> float:
    """
    Predict blood demand for a blood group (and optional component) over the
    next lead_time_days starting from start_date (defaults to today's real date).

    Because the training dataset records weekly demand per (blood_group, component),
    each day in the window is evaluated with its real (iso_week, month, day_of_week),
    converted to a daily rate (weekly_pred / 7.0), and summed across the window.
    """
    if model is None:
        raise RuntimeError("Model not trained. Call train_model() first.")

    anchor = date.today() if start_date is None else start_date
    total_demand = 0.0

    for offset in range(lead_time_days):
        target_day = anchor + timedelta(days=offset)
        week_num, month, day_of_week = date_to_features(target_day)
        features = prepare_prediction_features(
            blood_group=blood_group,
            component=component,
            week_number=week_num,
            month=month,
            day_of_week=day_of_week,
        )
        predictions = model.predict(features)
        daily_demand = max(0.0, float(np.sum(predictions))) / 7.0
        total_demand += daily_demand

    return round(total_demand, 2)


def predict_all_groups(
    lead_time_days: int = 7,
    component: Optional[str] = None,
) -> dict:
    """Predict demand for all blood groups over lead_time_days."""
    if model is None:
        raise RuntimeError("Model not trained. Call train_model() first.")

    return {
        bg: predict_demand(bg, lead_time_days, component=component)
        for bg in BLOOD_GROUPS
    }


def get_model_info() -> dict:
    """Return model performance metrics and comparison metadata."""
    if metrics is None:
        return {"error": "Model not trained"}
    return metrics


# Load cached artifact if valid; otherwise train fresh on module import
if not load_artifact():
    train_model()
