"""
Data loading and feature engineering for HEMORA AI forecasting.
"""
from datetime import date, datetime
import os
from typing import Optional, Tuple

import numpy as np
import pandas as pd

BLOOD_GROUPS = [
    "O_POS", "O_NEG", "A_POS", "A_NEG",
    "B_POS", "B_NEG", "AB_POS", "AB_NEG",
]

COMPONENTS = ["WHOLE_BLOOD", "Packed_RBC", "PLASMA", "PLATELETS"]

FEATURE_COLS = [
    "week_number",
    "month",
    "day_of_week",
    "blood_group_encoded",
    "component_encoded",
]

_BLOOD_GROUP_MAP = {bg: idx for idx, bg in enumerate(BLOOD_GROUPS)}
_COMPONENT_MAP = {comp: idx for idx, comp in enumerate(COMPONENTS)}


def get_dataset_path() -> str:
    """Return the absolute path to the historical blood demand CSV."""
    return os.path.join(os.path.dirname(__file__), "dataset.csv")


def load_dataset() -> pd.DataFrame:
    """Load the historical blood demand dataset."""
    return pd.read_csv(get_dataset_path())


def encode_blood_group(bg: str) -> int:
    """Encode blood group as an integer (-1 if unknown)."""
    return _BLOOD_GROUP_MAP.get(bg, -1)


def encode_component(comp: str) -> int:
    """Encode blood component as an integer (-1 if unknown)."""
    return _COMPONENT_MAP.get(comp, -1)


def date_to_features(target_date: Optional[date | datetime] = None) -> Tuple[int, int, int]:
    """
    Convert a calendar date into (iso_week, month, day_of_week).
    - iso_week: ISO week number clamped to 1..52
    - month: calendar month 1..12
    - day_of_week: Monday=0 .. Sunday=6
    Defaults to today's date when target_date is omitted.
    """
    if target_date is None:
        d = date.today()
    elif isinstance(target_date, datetime):
        d = target_date.date()
    else:
        d = target_date

    iso_week = min(d.isocalendar().week, 52)
    return iso_week, d.month, d.weekday()


def prepare_features(df: pd.DataFrame) -> tuple:
    """
    Prepare features and target from the dataset.
    Returns (X, y, feature_cols) where X is the feature matrix and y is the target.
    """
    df = df.copy()

    df["blood_group_encoded"] = df["blood_group"].apply(encode_blood_group)
    df["component_encoded"] = df["component"].apply(encode_component)

    X = df[FEATURE_COLS].values
    y = df["demand_units"].values

    return X, y, list(FEATURE_COLS)


def prepare_prediction_features(
    blood_group: str,
    component: Optional[str] = None,
    week_number: Optional[int] = None,
    month: Optional[int] = None,
    day_of_week: Optional[int] = None,
) -> np.ndarray:
    """
    Prepare feature rows for prediction.
    When week_number, month, or day_of_week are omitted, defaults to today's
    real calendar date via date_to_features().
    """
    default_week, default_month, default_dow = date_to_features()
    week = default_week if week_number is None else week_number
    mo = default_month if month is None else month
    dow = default_dow if day_of_week is None else day_of_week

    bg_encoded = encode_blood_group(blood_group)

    if component is not None:
        comp_encoded = encode_component(component)
        return np.array([[week, mo, dow, bg_encoded, comp_encoded]])

    features = [
        [week, mo, dow, bg_encoded, encode_component(comp)]
        for comp in COMPONENTS
    ]
    return np.array(features)
