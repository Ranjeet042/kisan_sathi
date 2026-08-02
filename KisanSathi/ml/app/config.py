"""Centralized settings for the ML service, mirroring the pattern used by
server/src/config/env.js on the Node side: read once, validate, export.
"""
import os
from pathlib import Path
from dotenv import load_dotenv

# Ensure .env is explicitly loaded from root and current directory
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE_DIR / os.environ.get("MODEL_DIR", "artifacts")
MODEL_DIR.mkdir(parents=True, exist_ok=True)

YIELD_MODEL_PATH = MODEL_DIR / "yield_model.joblib"

CORS_ORIGINS = [
    o.strip()
    for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://localhost:5000").split(",")
    if o.strip()
]

# --- Disease pipeline (video_processor + classifier + advisory_engine) --------

# Where generated advisory audio (gTTS mp3) files are written and served from.
AUDIO_DIR = BASE_DIR / os.environ.get("AUDIO_DIR", "artifacts/audio")
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
AUDIO_URL_PREFIX = "/audio"

# Active Learning: Unverified dataset location for auto-saving unknown crops
UNVERIFIED_DATASET_DIR = BASE_DIR / os.environ.get("UNVERIFIED_DATASET_DIR", "artifacts/unverified_dataset")
UNVERIFIED_DATASET_DIR.mkdir(parents=True, exist_ok=True)

# YOLOv8 weights for leaf/plant detection + unwanted-object filtering.
YOLO_WEIGHTS_PATH = os.environ.get("YOLO_WEIGHTS_PATH", str(MODEL_DIR / "leaf_detector.pt"))
YOLO_MIN_CONFIDENCE = float(os.environ.get("YOLO_MIN_CONFIDENCE", "0.20"))  # Further lowered from 0.30 to 0.20

# COCO classes we treat as "unwanted" when no custom leaf-only model is loaded.
# Removed "potted plant" from unwanted to allow plant/fruit detection
UNWANTED_COCO_CLASSES = {
    "person", "car", "truck", "bus", "motorcycle", "bicycle", "dog", "cat",
    "chair", "couch", "bed", "dining table", "tv", "laptop", "cell phone",
    "refrigerator", "toilet", "sink", "book", "clock", "vase",
}

# EfficientNet-B0 disease classifier checkpoint
CLASSIFIER_WEIGHTS_PATH = os.environ.get("CLASSIFIER_WEIGHTS_PATH", str(MODEL_DIR / "disease_classifier_multicrop.pt"))
CLASSIFIER_MIN_CONFIDENCE = float(os.environ.get("CLASSIFIER_MIN_CONFIDENCE", "0.70"))  # Updated to 70% threshold
CLASSIFIER_IMAGE_SIZE = 224

DEFAULT_DISEASE_CLASSES = [
    "Healthy",
    "Bacterial_Spot",
    "Early_Blight",
    "Late_Blight",
    "Leaf_Mold",
    "Powdery_Mildew",
    "Rust",
    "Septoria_Leaf_Spot",
    "Yellow_Leaf_Curl_Virus",
    "Mosaic_Virus",
]

# --- Gemini (Gen-AI Primary Advisory & Vision) ----------------------------------
GEMINI_API_KEY_1 = os.environ.get("GEMINI_API_KEY_1", os.environ.get("GOOGLE_GEMINI_API_KEY", "")).strip()
GEMINI_API_KEY_2 = os.environ.get("GEMINI_API_KEY_2", "").strip()
GEMINI_API_KEY_3 = os.environ.get("GEMINI_API_KEY_3", "").strip()

GEMINI_API_KEYS = [k for k in (GEMINI_API_KEY_1, GEMINI_API_KEY_2, GEMINI_API_KEY_3) if k]
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-flash-latest")

# --- Groq Fallback (Text Advisory when Gemini Rate-Limits) ----------------------
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

# --- OpenRouter Fallback (Vision AI for Unknown Crops when Gemini Fails) -------
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "").strip()
OPENROUTER_VISION_MODEL = os.environ.get("OPENROUTER_VISION_MODEL", "google/gemini-2.5-flash-lite")
OPENROUTER_MODEL = OPENROUTER_VISION_MODEL  # Backward compatibility for disease.py

# --- Video frame extraction -----------------------------------------------------
VIDEO_FRAMES_PER_SECOND = float(os.environ.get("VIDEO_FRAMES_PER_SECOND", "1"))
VIDEO_MAX_FRAMES = int(os.environ.get("VIDEO_MAX_FRAMES", "30"))
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/avi", "video/x-msvideo", "video/quicktime"}
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
MAX_UPLOAD_BYTES = 40 * 1024 * 1024  # 40MB