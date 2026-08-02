"""Active-learning capture — spec item 4.

POST /dataset/record
  multipart/form-data:
    file       - the diagnosed image
    crop       - crop slug (e.g. "papaya")
    disease    - disease slug/name (e.g. "papaya_ring_spot_virus")
    confidence - the fallback AI's confidence (0-1), only >=0.85 is saved
    source     - which provider produced this label (gemini/groq/openrouter),
                 for your own review/audit trail

Only called when the LOCAL classifier was NOT confident (<70%) and a
fallback vision AI (Gemini/OpenRouter) diagnosed it instead with >=85%
certainty — i.e. exactly the cases the local model currently gets wrong or
doesn't know, which is what you actually want more training data for.

Folder layout (one flat, easy-to-browse tree per crop/disease):

  artifacts/unverified_dataset/
    papaya/
      papaya_ring_spot_virus/
        2026-07-25T10-15-03_ab12cd34.jpg
        2026-07-25T10-15-03_ab12cd34.json   <- confidence, source, timestamp
    ...
    _index.jsonl   <- one line per saved sample, for a quick `wc -l` count
                       and easy batch-review tooling (pandas.read_json(lines=True))

Run a monthly retrain by pointing ml/training/train_classifier.py's
--data-dir at this folder (merged with the verified PlantVillage set) once
you've spot-checked a sample of it for label quality.
"""
import json
import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Form, HTTPException, UploadFile, File

from app import config

router = APIRouter(prefix="/dataset", tags=["active-learning"])

MIN_CONFIDENCE_TO_SAVE = 0.85


def _slugify(value: str) -> str:
    value = (value or "unknown").strip().lower()
    value = re.sub(r"[^a-z0-9]+", "_", value).strip("_")
    return value or "unknown"


@router.post("/record")
async def record_sample(
    file: UploadFile = File(...),
    crop: str = Form(...),
    disease: str = Form(...),
    confidence: float = Form(...),
    source: str = Form("unknown"),
):
    if confidence < MIN_CONFIDENCE_TO_SAVE:
        # Not an error — the caller just shouldn't have called this for a
        # low-confidence result. Silently no-op rather than 400, so a Node
        # caller doesn't need extra branching before firing this off.
        return {"saved": False, "reason": f"confidence {confidence:.2f} below {MIN_CONFIDENCE_TO_SAVE} threshold"}

    crop_slug = _slugify(crop)
    disease_slug = _slugify(disease)
    target_dir = config.UNVERIFIED_DATASET_DIR / crop_slug / disease_slug
    target_dir.mkdir(parents=True, exist_ok=True)

    ext = "".join(ch for ch in (file.filename or "").rsplit(".", 1)[-1:] if ch.isalnum()) or "jpg"
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H-%M-%S")
    sample_id = f"{stamp}_{uuid.uuid4().hex[:8]}"

    data = await file.read()
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large.")

    image_path = target_dir / f"{sample_id}.{ext}"
    image_path.write_bytes(data)

    meta = {
        "crop": crop_slug,
        "disease": disease_slug,
        "confidence": round(confidence, 4),
        "source": source,
        "savedAt": stamp,
        "file": image_path.name,
    }
    (target_dir / f"{sample_id}.json").write_text(json.dumps(meta, indent=2))

    # Append-only index across the whole dataset, so "how many new samples
    # this month" is a one-liner instead of walking every subfolder.
    index_path = config.UNVERIFIED_DATASET_DIR / "_index.jsonl"
    with index_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(meta) + "\n")

    return {"saved": True, "path": str(image_path.relative_to(config.UNVERIFIED_DATASET_DIR))}
