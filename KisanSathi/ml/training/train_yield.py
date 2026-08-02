"""Trains a small RandomForest yield-prediction model on synthetic data.

There is no public, ready-to-use per-farm yield dataset bundled with this
project, so we generate a physically-plausible synthetic dataset: yield peaks
near each crop category's ideal temperature/rainfall band and degrades
smoothly away from it, with soil/water/season multipliers and noise. This
gives the FastAPI service a real, swappable scikit-learn model to serve
today; retraining on real agronomic data later is a drop-in replacement —
just point this script at a CSV and keep the same feature/target contract.

Run:  python training/train_yield.py
Output: artifacts/yield_model.joblib
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
import joblib

from app.config import YIELD_MODEL_PATH

RNG = np.random.default_rng(42)

CROP_CATEGORIES = ["cereal", "pulse", "oilseed", "cash", "vegetable", "fruit"]
SOIL_TYPES = ["loamy", "sandy", "clay", "silty", "peaty", "chalky", "unknown"]
SEASONS = ["kharif", "rabi", "zaid"]
WATER_LEVELS = ["low", "medium", "high"]

# Ideal (temp_c, rainfall_mm, base_tons_per_ha) per crop category — rough,
# illustrative agronomic anchors, not authoritative figures.
IDEAL = {
    "cereal": (27, 900, 3.2),
    "pulse": (25, 600, 1.4),
    "oilseed": (26, 700, 1.6),
    "cash": (28, 1100, 4.5),
    "vegetable": (24, 650, 12.0),
    "fruit": (23, 1000, 15.0),
}

SOIL_MULT = {"loamy": 1.10, "silty": 1.05, "clay": 0.95, "sandy": 0.85, "peaty": 1.0, "chalky": 0.9, "unknown": 0.95}
WATER_MULT = {"low": 0.8, "medium": 1.0, "high": 1.1}


def synth_row():
    cat = RNG.choice(CROP_CATEGORIES)
    soil = RNG.choice(SOIL_TYPES)
    season = RNG.choice(SEASONS)
    water = RNG.choice(WATER_LEVELS)
    ideal_t, ideal_r, base = IDEAL[cat]

    temp = float(np.clip(RNG.normal(ideal_t, 6), 5, 48))
    rain = float(np.clip(RNG.normal(ideal_r, 350), 0, 3000))
    humidity = float(np.clip(RNG.normal(60, 15), 10, 100))

    temp_fit = np.exp(-((temp - ideal_t) ** 2) / (2 * 8 ** 2))
    rain_fit = np.exp(-((rain - ideal_r) ** 2) / (2 * 400 ** 2))
    yield_tph = base * temp_fit * rain_fit * SOIL_MULT[soil] * WATER_MULT[water]
    yield_tph *= RNG.normal(1.0, 0.08)  # measurement/field noise
    yield_tph = max(0.1, yield_tph)

    return {
        "cropCategory": cat,
        "soilType": soil,
        "season": season,
        "temperatureC": temp,
        "rainfallMm": rain,
        "humidity": humidity,
        "waterAvailability": water,
        "baseYieldTonsPerHa": base,
        "tonsPerHa": yield_tph,
    }


def build_dataset(n=6000):
    rows = [synth_row() for _ in range(n)]
    import pandas as pd  # local import: only needed at training time

    return pd.DataFrame(rows)


def main():
    df = build_dataset()

    feature_cols = [
        "cropCategory", "soilType", "season", "waterAvailability",
        "temperatureC", "rainfallMm", "humidity", "baseYieldTonsPerHa",
    ]
    categorical = ["cropCategory", "soilType", "season", "waterAvailability"]
    numeric = ["temperatureC", "rainfallMm", "humidity", "baseYieldTonsPerHa"]

    X = df[feature_cols]
    y = df["tonsPerHa"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42)

    pre = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore"), categorical),
    ], remainder="passthrough")

    model = Pipeline([
        ("pre", pre),
        ("rf", RandomForestRegressor(n_estimators=200, max_depth=10, random_state=42, n_jobs=-1)),
    ])

    model.fit(X_train, y_train)
    mae = mean_absolute_error(y_test, model.predict(X_test))
    print(f"[train_yield] validation MAE: {mae:.3f} tons/ha over {len(X_test)} samples")

    joblib.dump({"model": model, "feature_cols": feature_cols, "version": "yield-rf-v1"}, YIELD_MODEL_PATH)
    print(f"[train_yield] saved model to {YIELD_MODEL_PATH}")


if __name__ == "__main__":
    main()
