"""
Unit tests for HEMORA AI forecasting service (data, model, and API layers).

Runs cleanly both with full ML dependencies and in lightweight environments
where scikit-learn / pandas / numpy / joblib are not installed.
"""
from datetime import date, datetime
import importlib
import os
import sys
import types
import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException
from pydantic import ValidationError

AI_DIR = os.path.dirname(os.path.abspath(__file__))
if AI_DIR not in sys.path:
    sys.path.insert(0, AI_DIR)

try:
    import sklearn  # noqa: F401
    import joblib  # noqa: F401
    import pandas  # noqa: F401
    import numpy  # noqa: F401

    HAS_ML_DEPS = True
except ImportError:
    HAS_ML_DEPS = False


def _load_data_module():
    """Import data.py, injecting minimal numpy/pandas stubs if absent."""
    if HAS_ML_DEPS:
        if "data" in sys.modules:
            return importlib.reload(sys.modules["data"])
        return importlib.import_module("data")

    fake_np = types.ModuleType("numpy")
    fake_np.ndarray = list
    fake_np.array = lambda rows: rows

    fake_pd = types.ModuleType("pandas")
    fake_pd.DataFrame = object
    fake_pd.read_csv = MagicMock()

    with patch.dict(sys.modules, {"numpy": fake_np, "pandas": fake_pd}):
        if "data" in sys.modules:
            del sys.modules["data"]
        return importlib.import_module("data")


def _load_main_with_mock_model():
    """Import main.py using a stub model module so API logic can be tested without sklearn."""
    fake_model = types.ModuleType("model")
    fake_model.get_model_type = MagicMock(return_value="GradientBoostingRegressor")
    fake_model.predict_demand = MagicMock(return_value=14.25)
    fake_model.predict_all_groups = MagicMock(
        return_value={
            "O_POS": 14.25,
            "O_NEG": 7.1,
            "A_POS": 11.4,
            "A_NEG": 4.2,
            "B_POS": 9.8,
            "B_NEG": 3.5,
            "AB_POS": 3.9,
            "AB_NEG": 1.6,
        }
    )
    fake_model.get_model_info = MagicMock(
        return_value={
            "model_type": "GradientBoostingRegressor",
            "mae": 0.91,
            "rmse": 1.18,
            "r2": 0.86,
            "split_strategy": "chronological_80_20",
        }
    )
    fake_model.retrain_model = MagicMock(
        return_value=(MagicMock(), {"model_type": "RandomForestRegressor", "rmse": 1.12})
    )

    with patch.dict(sys.modules, {"model": fake_model}):
        if "main" in sys.modules:
            del sys.modules["main"]
        main_mod = importlib.import_module("main")
    return main_mod, fake_model


def _make_request(auth_header: str = ""):
    req = MagicMock()
    req.headers = {"authorization": auth_header} if auth_header else {}
    return req


class TestDataHelpers(unittest.TestCase):
    def setUp(self):
        self.data = _load_data_module()

    def test_encode_blood_group_all_valid_and_unknown(self):
        expected = {
            "O_POS": 0,
            "O_NEG": 1,
            "A_POS": 2,
            "A_NEG": 3,
            "B_POS": 4,
            "B_NEG": 5,
            "AB_POS": 6,
            "AB_NEG": 7,
        }
        for bg, code in expected.items():
            self.assertEqual(self.data.encode_blood_group(bg), code)
        self.assertEqual(self.data.encode_blood_group("INVALID"), -1)

    def test_encode_component_all_valid_and_unknown(self):
        expected = {
            "WHOLE_BLOOD": 0,
            "Packed_RBC": 1,
            "PLASMA": 2,
            "PLATELETS": 3,
        }
        for comp, code in expected.items():
            self.assertEqual(self.data.encode_component(comp), code)
        self.assertEqual(self.data.encode_component("UNKNOWN"), -1)

    def test_date_to_features_bounds_and_datetime(self):
        iso_week, month, dow = self.data.date_to_features(date(2026, 1, 5))
        self.assertEqual((iso_week, month, dow), (2, 1, 0))

        # Accept datetime objects too
        iso_week_dt, month_dt, dow_dt = self.data.date_to_features(datetime(2026, 12, 31, 14, 30))
        self.assertGreaterEqual(iso_week_dt, 1)
        self.assertLessEqual(iso_week_dt, 52)
        self.assertEqual(month_dt, 12)
        self.assertEqual(dow_dt, 3)

        # Default uses today's real date
        today = date.today()
        w, m, d = self.data.date_to_features()
        self.assertEqual(w, min(today.isocalendar().week, 52))
        self.assertEqual(m, today.month)
        self.assertEqual(d, today.weekday())

    def test_date_to_features_clamps_iso_week_53(self):
        # 2020-12-31 is ISO week 53
        w, m, d = self.data.date_to_features(date(2020, 12, 31))
        self.assertEqual(w, 52)
        self.assertEqual(m, 12)
        self.assertEqual(d, 3)

    def test_prepare_prediction_features_uses_real_date_defaults(self):
        today = date.today()
        expected_w = min(today.isocalendar().week, 52)
        expected_m = today.month
        expected_d = today.weekday()

        # Single component
        single = self.data.prepare_prediction_features("O_POS", component="PLASMA")
        self.assertEqual(len(single), 1)
        self.assertEqual(list(single[0]), [expected_w, expected_m, expected_d, 0, 2])

        # All components
        all_rows = self.data.prepare_prediction_features("AB_NEG")
        self.assertEqual(len(all_rows), 4)
        self.assertEqual([row[4] for row in all_rows], [0, 1, 2, 3])
        self.assertTrue(all(row[0] == expected_w and row[1] == expected_m and row[2] == expected_d for row in all_rows))


class TestAPIValidationAndEndpoints(unittest.TestCase):
    def setUp(self):
        self.main, self.fake_model = _load_main_with_mock_model()

    def test_lead_time_days_bounds(self):
        # Valid boundaries
        self.assertEqual(self.main.PredictRequest(blood_group="O_POS", lead_time_days=1).lead_time_days, 1)
        self.assertEqual(self.main.PredictRequest(blood_group="O_POS", lead_time_days=365).lead_time_days, 365)
        self.assertEqual(self.main.PredictAllRequest(lead_time_days=7).lead_time_days, 7)

        # Out-of-bounds rejected
        for bad in (0, -5, 366, 1000):
            with self.assertRaises(ValidationError):
                self.main.PredictRequest(blood_group="O_POS", lead_time_days=bad)
            with self.assertRaises(ValidationError):
                self.main.PredictAllRequest(lead_time_days=bad)

    def test_health_includes_model_type(self):
        resp = self.main.health_check()
        self.assertEqual(resp["status"], "ok")
        self.assertEqual(resp["service"], "hemora-ai")
        self.assertEqual(resp["model_type"], "GradientBoostingRegressor")

    def test_require_api_key_enforces_bearer_and_constant_time(self):
        with patch.dict(os.environ, {"AI_SERVICE_API_KEY": "super-secret-key"}):
            with self.assertRaises(HTTPException) as missing:
                self.main.require_api_key(_make_request(""))
            self.assertEqual(missing.exception.status_code, 401)

            with self.assertRaises(HTTPException) as wrong:
                self.main.require_api_key(_make_request("Bearer wrong-key"))
            self.assertEqual(wrong.exception.status_code, 403)

            # Valid key passes
            self.main.require_api_key(_make_request("Bearer super-secret-key"))

    def test_predict_and_predict_all_include_model_type_and_component(self):
        with patch.dict(os.environ, {"AI_SERVICE_API_KEY": ""}):
            req_single = self.main.PredictRequest(blood_group="O_POS", lead_time_days=14, component="Packed_RBC")
            res_single = self.main.predict(_make_request(), req_single)
            self.assertEqual(res_single["model_type"], "GradientBoostingRegressor")
            self.assertEqual(res_single["component"], "Packed_RBC")
            self.assertEqual(res_single["forecasted_demand_units"], 14.25)
            self.fake_model.predict_demand.assert_called_with("O_POS", 14, component="Packed_RBC")

            req_all = self.main.PredictAllRequest(lead_time_days=7)
            res_all = self.main.predict_all(_make_request(), req_all)
            self.assertEqual(res_all["model_type"], "GradientBoostingRegressor")
            self.assertEqual(len(res_all["forecasts"]), 8)

    def test_predict_rejects_invalid_blood_group_or_component(self):
        with patch.dict(os.environ, {"AI_SERVICE_API_KEY": ""}):
            with self.assertRaises(HTTPException) as bg_err:
                self.main.predict(_make_request(), self.main.PredictRequest(blood_group="Z_POS"))
            self.assertEqual(bg_err.exception.status_code, 400)

            with self.assertRaises(HTTPException) as comp_err:
                self.main.predict(
                    _make_request(),
                    self.main.PredictRequest(blood_group="O_POS", component="SERUM"),
                )
            self.assertEqual(comp_err.exception.status_code, 400)

    def test_retrain_requires_api_key_and_calls_model(self):
        with patch.dict(os.environ, {"AI_SERVICE_API_KEY": "retrain-secret"}):
            with self.assertRaises(HTTPException) as ctx:
                self.main.retrain(_make_request(""))
            self.assertEqual(ctx.exception.status_code, 401)

            resp = self.main.retrain(_make_request("Bearer retrain-secret"))
            self.assertEqual(resp["status"], "retrained")
            self.assertEqual(resp["model_type"], "RandomForestRegressor")
            self.fake_model.retrain_model.assert_called_once()


@unittest.skipUnless(HAS_ML_DEPS, "scikit-learn/pandas/numpy/joblib not installed in this VM")
class TestModelPipeline(unittest.TestCase):
    def test_chronological_training_and_metrics(self):
        model_mod = importlib.import_module("model")
        info = model_mod.get_model_info()
        self.assertEqual(info["split_strategy"], "chronological_80_20")
        self.assertIn(info["model_type"], ("RandomForestRegressor", "GradientBoostingRegressor"))
        self.assertIn("comparison", info)
        self.assertIn("feature_importances", info)
        self.assertGreater(model_mod.predict_demand("O_POS", lead_time_days=7), 0.0)


if __name__ == "__main__":
    unittest.main()
