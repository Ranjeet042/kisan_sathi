"""Generate synthetic training data for the yield and soil-health models.

There is no real agronomic dataset bundled with this repo yet. These
generators encode simple, documented agronomic assumptions (crops have an
ideal temperature/rainfall band; yield falls off the further conditions are
from that band; soil health depends on pH distance from neutral and NPK
sufficiency) so the rest of the ML pipeline (training, serving, the API
contract) can be built and tested end to end.

Replace this module with a loader for real data (e.g. ICAR district-level
yield records, soil health card data) when available — `train_yield.py` and
`train_soil.py` only depend on the two DataFrame shapes produced here.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

RNG = np.random.default_rng(42)

CROPS = {
    # slug: (ideal_temp_c, ideal_rainfall_mm, base_yield_tons_per_ha)
    "rice": (27, 1200, 4.0),
    "wheat": (18, 500, 3.5),
    "maize": (24, 700, 3.0),
    "cotton": (28, 600, 1.8),
    "sugarcane": (26, 1500, 70.0),
    "soybean": (25, 650, 2.2),
    "groundnut": (27, 550, 1.6),
    "mustard": (16, 400, 1.4),
    "chickpea": (20, 400, 1.5),
    "potato": (18, 500, 20.0),
}
SOIL_TYPES = ["loamy", "sandy", "clay", "silty", "peaty", "chalky"]
SEASONS = ["kharif", "rabi", "zaid"]
WATER_LEVELS = {"low": 0.0, "medium": 1.0, "high": 2.0}


def _fit_penalty(actual: np.ndarray, ideal: float, spread: float) -> np.ndarray:
    """1.0 at the ideal value, decaying towards 0 as distance grows."""
    return np.exp(-0.5 * ((actual - ideal) / spread) ** 2)


def generate_yield_dataset(n_rows: int = 6000) -> pd.DataFrame:
    rows = []
    crop_slugs = list(CROPS.keys())
    for _ in range(n_rows):
        crop = crop_slugs[RNG.integers(0, len(crop_slugs))]
        ideal_temp, ideal_rain, base_yield = CROPS[crop]

        soil_type = SOIL_TYPES[RNG.integers(0, len(SOIL_TYPES))]
        season = SEASONS[RNG.integers(0, len(SEASONS))]
        temp_c = float(np.clip(RNG.normal(ideal_temp, 6), 5, 45))
        rainfall_mm = float(np.clip(RNG.normal(ideal_rain, ideal_rain * 0.35), 50, 3000))
        humidity = float(np.clip(RNG.normal(60, 15), 20, 95))
        water = list(WATER_LEVELS.keys())[RNG.integers(0, 3)]
        area_ha = float(np.clip(RNG.exponential(1.5), 0.1, 20))

        temp_fit = _fit_penalty(temp_c, ideal_temp, 8)
        rain_fit = _fit_penalty(rainfall_mm, ideal_rain, ideal_rain * 0.5)
        water_fit = 0.7 + 0.15 * WATER_LEVELS[water]
        soil_fit = {"loamy": 1.05, "clay": 0.95, "sandy": 0.85, "silty": 1.0, "peaty": 0.9, "chalky": 0.8}[soil_type]
        noise = RNG.normal(1.0, 0.08)

        tons_per_ha = max(0.05, base_yield * temp_fit * rain_fit * water_fit * soil_fit * noise)

        rows.append(
            {
                "crop_slug": crop,
                "soil_type": soil_type,
                "season": season,
                "water_availability": water,
                "temperature_c": round(temp_c, 1),
                "rainfall_mm": round(rainfall_mm, 1),
                "humidity": round(humidity, 1),
                "area_hectares": round(area_ha, 2),
                "tons_per_ha": round(tons_per_ha, 3),
            }
        )
    return pd.DataFrame(rows)


def generate_soil_dataset(n_rows: int = 4000) -> pd.DataFrame:
    rows = []
    for _ in range(n_rows):
        ph = float(np.clip(RNG.normal(6.8, 1.0), 3.5, 9.5))
        n = float(np.clip(RNG.normal(280, 100), 20, 600))   # kg/ha
        p = float(np.clip(RNG.normal(20, 12), 1, 80))
        k = float(np.clip(RNG.normal(180, 90), 20, 500))
        organic_carbon = float(np.clip(RNG.normal(0.6, 0.3), 0.05, 2.0))  # %

        ph_penalty = _fit_penalty(ph, 6.8, 1.0)
        npk_score = np.clip((n / 280 + p / 20 + k / 180) / 3, 0, 2)
        oc_score = np.clip(organic_carbon / 0.75, 0, 2)
        health_score = 0.4 * ph_penalty + 0.4 * np.clip(npk_score / 1.5, 0, 1) + 0.2 * np.clip(oc_score / 1.5, 0, 1)

        if health_score >= 0.75:
            health = "excellent"
        elif health_score >= 0.55:
            health = "good"
        elif health_score >= 0.35:
            health = "fair"
        else:
            health = "poor"

        rows.append(
            {
                "ph": round(ph, 2),
                "nitrogen": round(n, 1),
                "phosphorus": round(p, 1),
                "potassium": round(k, 1),
                "organic_carbon": round(organic_carbon, 3),
                "health": health,
            }
        )
    return pd.DataFrame(rows)


if __name__ == "__main__":
    import pathlib

    out_dir = pathlib.Path(__file__).resolve().parents[2] / "data" / "processed"
    out_dir.mkdir(parents=True, exist_ok=True)
    generate_yield_dataset().to_csv(out_dir / "yield_synthetic.csv", index=False)
    generate_soil_dataset().to_csv(out_dir / "soil_synthetic.csv", index=False)
    print(f"Wrote synthetic datasets to {out_dir}")
