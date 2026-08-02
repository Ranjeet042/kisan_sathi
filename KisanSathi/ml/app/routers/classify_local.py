"""Local-only classification endpoint — no Gemini call.

POST /disease/classify-local
  multipart/form-data:
    file - image or video of the crop

Wires together:
  video_processor.process_upload -> validated + cropped plant/leaf image
  classifier.classify_leaf       -> EfficientNet-B0 disease prediction

Deliberately stops there. The Node server decides what to do with the
result (trust it if confidence is high enough, or fall back to a vision AI
if not) — this endpoint never talks to Gemini/OpenRouter/Groq itself, so
"run the local classifier" and "call an external AI" are two fully separate
steps, not bundled together like /disease/analyze does.
"""
from fastapi import APIRouter, HTTPException, UploadFile, File

from app import config
from app.pipeline.video_processor import process_upload, InvalidMediaError
from app.pipeline.classifier import classify_leaf

router = APIRouter(prefix="/disease", tags=["disease-classify-local"])


@router.post("/classify-local")
async def classify_local(file: UploadFile = File(..., description="Image or video of the crop")):
    data = await file.read()
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 40MB).")

    try:
        processed = process_upload(data, file.content_type or "")
    except InvalidMediaError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    result = classify_leaf(processed.cropped)

    return {
        "disease": result.disease,
        "confidence": round(result.confidence, 4),
        "topK": result.top_k,
        "modelReady": result.model_ready,
        "detection": {
            "label": processed.detection.label,
            "confidence": round(processed.detection.confidence, 4),
            "frameIndex": processed.frame_index,
        },
    }
