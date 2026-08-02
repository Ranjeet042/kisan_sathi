"""KisanSathi ML service — FastAPI.

Exposes model-backed endpoints the Node server calls into for tasks that
benefit from a real trained model rather than an LLM prompt: yield prediction
(scikit-learn RandomForest) and a first-pass disease screen from a photo.
The Node server (server/src/services/ai.service.js) already has an LLM-based
fallback for both, so this service can be scaled, retrained, or swapped
independently without breaking the rest of the app.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import CORS_ORIGINS, AUDIO_DIR, AUDIO_URL_PREFIX
from app.routers import yield_predict, disease, analyze, validate, classify_local, dataset

app = FastAPI(
    title="KisanSathi ML Service",
    version="0.2.0",
    description=(
        "Yield prediction, a heuristic disease screen, and the full "
        "YOLOv8 -> EfficientNet-B0 -> Gemini -> gTTS disease-analysis pipeline."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(yield_predict.router)
app.include_router(disease.router)       # legacy heuristic screen: POST /disease/classify
app.include_router(validate.router)      # gatekeeper: POST /disease/validate (YOLO only, no classifier needed)
app.include_router(classify_local.router)  # local-only: POST /disease/classify-local (YOLO + PyTorch classifier, no Gemini)
app.include_router(analyze.router)       # full pipeline: POST /disease/analyze
app.include_router(dataset.router)       # active-learning capture: POST /dataset/record

# Serves gTTS-generated advisory mp3 files so the client can fetch audioUrl directly.
app.mount(AUDIO_URL_PREFIX, StaticFiles(directory=str(AUDIO_DIR)), name="audio")


@app.get("/healthz")
def healthz():
    return {"ok": True, "service": "kisansathi-ml"}
