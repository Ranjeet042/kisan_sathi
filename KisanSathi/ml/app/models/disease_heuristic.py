"""Heuristic (non-neural) leaf disease screener.

IMPORTANT: This is a placeholder computer-vision stage, not a trained CNN.
No labeled plant-disease image dataset ships with this project, so a real
classifier can't be trained here. Instead we compute simple color-distribution
signals from the uploaded photo (yellowing, brown/necrotic spotting, powdery
white coverage) and map them to a plausible disease category and confidence
band. This keeps the endpoint honest (real signal from the actual photo,
not a guess) while remaining a clear drop-in target: swap `classify()` for a
loaded CNN (e.g. a fine-tuned MobileNet/EfficientNet on PlantVillage) without
touching the router or the server contract.
"""
from io import BytesIO
from typing import List

import numpy as np
from PIL import Image

MODEL_VERSION = "disease-heuristic-v1"


def _color_signals(img: Image.Image) -> dict:
    img = img.convert("RGB").resize((128, 128))
    arr = np.asarray(img).astype(np.float32) / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]

    yellow = np.mean((r > 0.5) & (g > 0.5) & (b < 0.55) & ((r - b) > 0.12))
    brown = np.mean((r > 0.3) & (r < 0.65) & (g < 0.45) & (b < 0.35))
    white_powder = np.mean((r > 0.75) & (g > 0.75) & (b > 0.75))
    green = np.mean((g > r) & (g > b))

    return {
        "yellow_ratio": float(yellow),
        "brown_ratio": float(brown),
        "white_ratio": float(white_powder),
        "green_ratio": float(green),
    }


def classify(image_bytes: bytes) -> dict:
    img = Image.open(BytesIO(image_bytes))
    sig = _color_signals(img)

    signals: List[str] = []
    disease = "Healthy / no clear symptoms detected"
    confidence = 0.55
    chemical: List[str] = []
    organic: List[str] = []
    prevention: List[str] = [
        "Inspect plants weekly for early signs of stress or spotting.",
        "Avoid overhead irrigation late in the day to reduce leaf wetness duration.",
    ]

    if sig["white_ratio"] > 0.08:
        disease = "Powdery mildew (suspected)"
        confidence = min(0.9, 0.5 + sig["white_ratio"])
        signals.append(f"white/powdery coverage {sig['white_ratio']*100:.0f}% of leaf area")
        chemical = ["Sulfur-based fungicide", "Potassium bicarbonate spray"]
        organic = ["Neem oil spray (every 7 days)", "Diluted milk spray (1:9 with water)"]
        prevention.append("Improve airflow between plants; avoid overcrowding.")
    elif sig["brown_ratio"] > 0.12:
        disease = "Leaf blight / necrotic spotting (suspected)"
        confidence = min(0.88, 0.5 + sig["brown_ratio"])
        signals.append(f"brown/necrotic area {sig['brown_ratio']*100:.0f}% of leaf area")
        chemical = ["Copper oxychloride fungicide", "Mancozeb spray"]
        organic = ["Remove and destroy affected leaves", "Trichoderma-based biofungicide"]
        prevention.append("Practice crop rotation and remove crop debris after harvest.")
    elif sig["yellow_ratio"] > 0.18:
        disease = "Nutrient deficiency or early chlorosis (suspected)"
        confidence = min(0.8, 0.45 + sig["yellow_ratio"])
        signals.append(f"yellowing across {sig['yellow_ratio']*100:.0f}% of leaf area")
        chemical = ["Foliar micronutrient spray (Zn, Fe, Mg mix)"]
        organic = ["Compost tea or vermicompost application"]
        prevention.append("Get a soil test done to confirm the deficient nutrient before treating.")
    else:
        signals.append("no strong discoloration signal detected in the photo")

    return {
        "disease": disease,
        "confidence": round(confidence, 2),
        "signals": signals,
        "chemical": chemical,
        "organic": organic,
        "prevention": prevention,
        "modelVersion": MODEL_VERSION,
    }
