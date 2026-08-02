"""Validate-only endpoint — spec items 1 & 2, without requiring the
fine-tuned EfficientNet classifier.

Why this exists separately from /disease/analyze: training a custom disease
classifier needs a labeled dataset (PlantVillage etc.) that not every setup
has yet. This endpoint still gives you the real, useful part immediately —
reject unrelated photos/videos, confirm a leaf/plant is actually present, and
return a cropped (noise-removed) image — so the Node server's existing
Gemini-vision diagnosis can run on a *validated, cropped* photo instead of
blindly accepting anything, while /disease/analyze remains available for the
full local pipeline once a classifier checkpoint exists.
"""
import base64
from io import BytesIO

from fastapi import APIRouter, HTTPException, UploadFile, File

from app import config
from app.pipeline.video_processor import process_upload, InvalidMediaError

router = APIRouter(prefix="/disease", tags=["disease-validate"])


@router.post("/validate")
async def validate(file: UploadFile = File(..., description="Image or video of the crop")):
    data = await file.read()
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 40MB).")

    try:
        processed = process_upload(data, file.content_type or "")
    except InvalidMediaError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    buf = BytesIO()
    processed.cropped.convert("RGB").save(buf, format="JPEG", quality=90)
    cropped_b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    return {
        "valid": True,
        "detection": {
            "label": processed.detection.label,
            "confidence": round(processed.detection.confidence, 4),
            "frameIndex": processed.frame_index,
        },
        "croppedImageBase64": cropped_b64,
        "mimeType": "image/jpeg",
    }
