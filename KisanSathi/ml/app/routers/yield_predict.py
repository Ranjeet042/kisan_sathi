"""Yield prediction endpoint backed by the trained RandomForest model."""
import joblib
import pandas as pd
from fastapi import APIRouter, HTTPException

from app.config import YIELD_MODEL_PATH
from app.schemas import YieldPredictRequest, YieldPredictResponse

router = APIRouter(prefix="/predict", tags=["yield"])

_bundle = None


def _load():
    global _bundle
    if _bundle is None:
        if not YIELD_MODEL_PATH.exists():
            raise HTTPException(
                status_code=503,
                detail="Yield model not trained yet. Run `python training/train_yield.py` first.",
            )
        _bundle = joblib.load(YIELD_MODEL_PATH)
    return _bundle


@router.post("/yield", response_model=YieldPredictResponse)
def predict_yield(req: YieldPredictRequest):
    bundle = _load()
    model = bundle["model"]

    row = {
        "cropCategory": req.cropCategory,
        "soilType": req.soilType,
        "season": req.season,
        "waterAvailability": req.waterAvailability,
        "temperatureC": req.temperatureC,
        "rainfallMm": req.rainfallMm,
        "humidity": req.humidity,
        "baseYieldTonsPerHa": req.baseYieldTonsPerHa if req.baseYieldTonsPerHa is not None else 2.5,
    }
    X = pd.DataFrame([row])[bundle["feature_cols"]]
    tons_per_ha = float(model.predict(X)[0])
    total_tons = tons_per_ha * req.areaHectares

    return YieldPredictResponse(
        tonsPerHa=round(tons_per_ha, 3),
        totalTons=round(total_tons, 3),
        confidence=0.8,
        modelVersion=bundle.get("version", "yield-rf-v1"),
    )
