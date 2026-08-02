"""Full disease-analysis pipeline endpoint.

POST /disease/analyze
  multipart/form-data:
    file          - image (.jpg/.png/.webp) OR video (.mp4/.avi)
    crop_name     - e.g. "Tomato"
    language_code - e.g. "hi", "pa", "te" ...
    weather_summary - free-text forecast summary, e.g.
                      "Humid, 28-34C, rain expected in 2 days"

Wires together (per spec):
  video_processor.process_upload   -> validated + cropped plant/leaf image
  classifier.classify_leaf         -> EfficientNet-B0 disease prediction
  advisory_engine.build_advisory   -> Gemini multilingual report + gTTS mp3
"""
from fastapi import APIRouter, Form, HTTPException, UploadFile, File

from app import config
from app.pipeline.video_processor import process_upload, InvalidMediaError
from app.pipeline.classifier import classify_leaf
from app.pipeline.advisory_engine import build_advisory
from app.schemas import AnalyzeResponse, DetectionInfo, ClassificationInfo

router = APIRouter(prefix="/disease", tags=["disease-analyze"])


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    file: UploadFile = File(..., description="Image (.jpg/.png/.webp) or video (.mp4/.avi) of the crop"),
    crop_name: str = Form(..., description="e.g. Tomato, Wheat, Cotton"),
    language_code: str = Form(..., description="e.g. hi, pa, te, ta, bn, mr, gu, kn, ml, ur, en"),
    weather_summary: str = Form("", description="Free-text forecast summary for the advisory prompt"),
):
    data = await file.read()
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 40MB).")

    # --- Step 1 & 2: validate + crop (video_processor.py) ---------------------
    try:
        processed = process_upload(data, file.content_type or "")
    except InvalidMediaError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    # --- Step 3: classify the cropped leaf (classifier.py) ---------------------
    result = classify_leaf(processed.cropped)

    if not result.model_ready:
        # Be honest rather than returning a meaningless "confident" guess from
        # an untrained head — this is a config/ops issue, not a bad photo.
        raise HTTPException(
            status_code=503,
            detail=(
                "Disease classifier isn't trained yet. Fine-tune EfficientNet-B0 with "
                "ml/training/train_classifier.py and set CLASSIFIER_WEIGHTS_PATH."
            ),
        )

    if not result.is_confident:
        raise HTTPException(
            status_code=422,
            detail="Image not clear enough to confirm the disease. Please retake a closer, well-lit photo of the affected leaf.",
        )

    # --- Step 4 & 5: Gemini advisory + gTTS audio (advisory_engine.py) ---------
    try:
        report = build_advisory(
            crop_name=crop_name,
            disease=result.disease,
            weather_summary=weather_summary or "No forecast data provided.",
            language_code=language_code,
        )
    except RuntimeError as exc:
        # Gemini/gTTS misconfigured or unreachable — return the classification
        # result anyway rather than discarding real, valid work.
        raise HTTPException(status_code=502, detail=f"Advisory generation failed: {exc}") from exc

    return AnalyzeResponse(
        detection=DetectionInfo(
            label=processed.detection.label,
            confidence=round(processed.detection.confidence, 4),
            frameIndex=processed.frame_index,
        ),
        classification=ClassificationInfo(
            disease=result.disease,
            confidence=result.confidence,
            topK=result.top_k,
            modelReady=result.model_ready,
        ),
        cropName=crop_name,
        languageCode=language_code,
        advisoryText=report.text,
        audioUrl=report.audio_url,
        audioPath=report.audio_path,
    )
