"""
HEMORA AI Forecasting Service
FastAPI application that serves blood demand predictions.
"""
import hmac
import os
from typing import Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

import model

app = FastAPI(
    title="HEMORA AI Forecasting Service",
    description="Blood demand forecasting using machine learning",
    version="1.1.0",
)

# API key authentication for backend-to-AI communication
# Set AI_SERVICE_API_KEY environment variable on both the backend and AI service
security = HTTPBearer()


def get_api_key() -> str:
    """Get the API key from environment variable."""
    return os.environ.get("AI_SERVICE_API_KEY", "")


def verify_api_key(credentials: HTTPAuthorizationCredentials) -> bool:
    """Verify the API key matches the configured key."""
    expected_key = get_api_key()
    if not expected_key:
        # If no API key is configured, allow access (development mode)
        return True
    return hmac.compare_digest(credentials.credentials, expected_key)


def require_api_key(request: Request) -> None:
    """Require API key authentication on protected endpoints."""
    expected_key = get_api_key()
    if not expected_key:
        # If no API key is configured, allow access (development mode)
        return

    auth_header = request.headers.get("authorization", "")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid authorization header",
        )

    token = auth_header.replace("Bearer ", "", 1)
    if not hmac.compare_digest(token, expected_key):
        raise HTTPException(
            status_code=403,
            detail="Invalid API key",
        )


class PredictRequest(BaseModel):
    blood_group: str
    lead_time_days: int = Field(default=7, ge=1, le=365)
    component: Optional[str] = None


class PredictAllRequest(BaseModel):
    lead_time_days: int = Field(default=7, ge=1, le=365)
    component: Optional[str] = None


# Valid blood groups and components
VALID_BLOOD_GROUPS = {
    "O_POS", "O_NEG", "A_POS", "A_NEG",
    "B_POS", "B_NEG", "AB_POS", "AB_NEG",
}
VALID_COMPONENTS = {"WHOLE_BLOOD", "Packed_RBC", "PLASMA", "PLATELETS"}


def _validate_component(component: Optional[str]) -> None:
    if component is not None and component not in VALID_COMPONENTS:
        raise HTTPException(
            status_code=400,
            detail="Invalid component. Must be one of: WHOLE_BLOOD, Packed_RBC, PLASMA, PLATELETS",
        )


@app.get("/health")
def health_check():
    """Health check endpoint — no authentication required."""
    return {
        "status": "ok",
        "service": "hemora-ai",
        "model_type": model.get_model_type(),
    }


@app.post("/predict")
def predict(request: Request, req: PredictRequest):
    """
    Predict blood demand for a specific blood group (and optional component).
    Returns forecasted demand in units and the active model_type.
    Requires API key authentication.
    """
    require_api_key(request)

    if req.blood_group not in VALID_BLOOD_GROUPS:
        raise HTTPException(
            status_code=400,
            detail="Invalid blood_group. Must be one of: O_POS, O_NEG, A_POS, A_NEG, B_POS, B_NEG, AB_POS, AB_NEG",
        )
    _validate_component(req.component)

    try:
        demand = model.predict_demand(
            req.blood_group,
            req.lead_time_days,
            component=req.component,
        )
        return {
            "blood_group": req.blood_group,
            "component": req.component,
            "forecasted_demand_units": demand,
            "lead_time_days": req.lead_time_days,
            "model_type": model.get_model_type(),
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Prediction failed")


@app.post("/predict/all")
def predict_all(request: Request, req: PredictAllRequest):
    """
    Predict blood demand for all blood groups.
    Returns a dict of blood_group -> forecasted_demand_units and model_type.
    Requires API key authentication.
    """
    require_api_key(request)
    _validate_component(req.component)

    try:
        results = model.predict_all_groups(
            req.lead_time_days,
            component=req.component,
        )
        return {
            "lead_time_days": req.lead_time_days,
            "component": req.component,
            "model_type": model.get_model_type(),
            "forecasts": results,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Prediction failed")


@app.get("/model-info")
def model_info(request: Request):
    """
    Return model performance metrics and comparison results.
    Requires API key authentication.
    """
    require_api_key(request)

    info = model.get_model_info()
    if "error" in info:
        raise HTTPException(status_code=503, detail="Model info unavailable")
    return info


@app.post("/retrain")
def retrain(request: Request):
    """
    Force fresh model retraining and persist the new artifact.
    Requires API key authentication.
    """
    require_api_key(request)

    try:
        _, info = model.retrain_model()
        return {
            "status": "retrained",
            "model_type": info.get("model_type"),
            "metrics": info,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Retraining failed")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
