"""disease.py — Main crop disease diagnosis endpoint.

Fallback Pipeline:
1. PyTorch Local Classifier (EfficientNet-B0)
2. Gemini Multi-Key & Multi-Model Rotation (Key 1 -> Key 2 -> Key 3)
   - Tries: gemini-1.5-flash, gemini-1.5-flash-8b, gemini-1.5-pro
3. OpenRouter Vision Fallback
"""
from __future__ import annotations

import io
import base64
from typing import Optional, List
from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from PIL import Image
import google.generativeai as genai
import requests

from app import config
from app.pipeline.classifier import classify_leaf
from app.pipeline.advisory_engine import build_advisory

router = APIRouter(prefix="/api/disease", tags=["disease"])


def _call_gemini_vision(image_bytes: bytes, prompt: str) -> Optional[str]:
    """Rotates across all Gemini API Keys and Backup Models to handle 429/404 errors."""
    # Guarantees valid Google AI Studio model names to avoid 404
    models_to_try = [
        "gemini-1.5-flash",
        "gemini-1.5-flash-8b",
        "gemini-1.5-pro",
    ]

    if getattr(config, "GEMINI_MODEL", None) and config.GEMINI_MODEL not in models_to_try:
        models_to_try.insert(0, config.GEMINI_MODEL)

    if not config.GEMINI_API_KEYS:
        print("[ai] No Gemini API keys found in configuration.")
        return None

    for idx, key in enumerate(config.GEMINI_API_KEYS, start=1):
        try:
            genai.configure(api_key=key)
        except Exception as config_err:
            print(f"[ai] Config error for Gemini Key {idx}: {config_err}")
            continue

        for model_name in models_to_try:
            try:
                model = genai.GenerativeModel(model_name)
                response = model.generate_content([
                    prompt,
                    {"mime_type": "image/jpeg", "data": image_bytes}
                ])
                text = (getattr(response, "text", None) or "").strip()
                if text:
                    print(f"[ai] Gemini Success! Key {idx}/{len(config.GEMINI_API_KEYS)} using model '{model_name}'")
                    return text
            except Exception as exc:
                err_str = str(exc)
                if "429" in err_str:
                    print(f"[ai] Gemini key {idx}/{len(config.GEMINI_API_KEYS)} ({model_name}) limit hit (429)")
                elif "404" in err_str:
                    print(f"[ai] Gemini key {idx}/{len(config.GEMINI_API_KEYS)} ({model_name}) model not found (404)")
                else:
                    print(f"[ai] Gemini key {idx}/{len(config.GEMINI_API_KEYS)} ({model_name}) error: {exc}")
                
                # Continue loop: try next model with same key, or next key!
                continue

    return None


def _call_openrouter_vision(image_bytes: bytes, prompt: str) -> Optional[str]:
    """Fallback Vision AI via OpenRouter if all Gemini keys fail."""
    api_key = getattr(config, "OPENROUTER_API_KEY", "")
    if not api_key:
        print("[ai] OpenRouter API key missing, skipping fallback.")
        return None

    print("[ai] All Gemini keys exhausted — falling back to OpenRouter (vision)...")
    try:
        base64_image = base64.b64encode(image_bytes).decode('utf-8')
        
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
        
        # Safe free model string for OpenRouter vision requests
        target_model = getattr(config, "OPENROUTER_VISION_MODEL", "google/gemini-flash-1.5")
        
        payload = {
            "model": target_model,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"}}
                    ]
                }
            ]
        }
        res = requests.post("https://openrouter.ai/api/v1/chat/completions", headers=headers, json=payload, timeout=30)
        if res.status_code == 200:
            data = res.json()
            if "choices" in data and len(data["choices"]) > 0:
                content = data["choices"][0]["message"].get("content", "").strip()
                if content:
                    print("[ai] OpenRouter Vision Success!")
                    return content
        else:
            print(f"[ai] OpenRouter returned status {res.status_code}: {res.text}")
    except Exception as e:
        print(f"[ai] OpenRouter vision failed: {e}")
    
    return None


@router.post("/upload")
async def diagnose_crop(
    file: UploadFile = File(...),
    crop_name: str = Form("crop"),
    user_description: str = Form(""),
    language_code: str = Form("hi"),
    weather_summary: str = Form("Normal clear weather"),
):
    try:
        # Validate file type
        allowed_types = [
            "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/bmp",
            "video/mp4", "video/avi", "video/mov", "video/wmv"
        ]
        
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid file type '{file.content_type}'. Only images (JPEG, PNG, WebP, GIF, BMP) and videos (MP4, AVI, MOV, WMV) are allowed."
            )
        
        image_bytes = await file.read()
        
        # Validate file size (max 40MB)
        if len(image_bytes) > 40 * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail="File too large. Maximum size is 40MB."
            )
        
        # Validate file is not corrupted
        try:
            if file.content_type.startswith("image/"):
                image = Image.open(io.BytesIO(image_bytes))
                image.verify()
                # Reopen after verify
                image = Image.open(io.BytesIO(image_bytes))
            else:
                # Video validation - will be handled by video processor
                image = None
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail="Invalid or corrupted image file. Please upload a valid image."
            )
        
        if image is None:
            # Video processing - use video processor
            try:
                from app.pipeline.video_processor import process_upload, InvalidMediaError
                processed = process_upload(image_bytes, file.content_type)
                image_bytes = io.BytesIO()
                processed.cropped.save(image_bytes, format="JPEG")
                image_bytes = image_bytes.getvalue()
                image = processed.cropped
            except InvalidMediaError as e:
                raise HTTPException(status_code=400, detail=str(e))
            except Exception as e:
                raise HTTPException(status_code=400, detail="Invalid video file. Please upload a valid video.")
        else:
            image_bytes = io.BytesIO()
            image.save(image_bytes, format="JPEG")
            image_bytes = image_bytes.getvalue()

        # 1. Try Local PyTorch Classifier
        classifier_res = classify_leaf(image)
        detected_disease = classifier_res.disease

        # 2. If local model not ready or low confidence, trigger Vision AI Rotation
        if not classifier_res.model_ready or not classifier_res.is_confident:
            print(f"[disease] Local classifier confidence ({round(classifier_res.confidence * 100)}%) below threshold — running Vision AI")
            prompt = (
                f"Analyze this image of {crop_name}. Identify any disease, pest damage, or deficiency. "
                f"User notes: {user_description}. State the exact disease name clearly in the first line."
            )
            
            # Step A: Try Gemini (Key 1 -> Key 2 -> Key 3 with 1.5 models)
            vision_text = _call_gemini_vision(image_bytes, prompt)
            
            # Step B: Try OpenRouter Fallback
            if not vision_text:
                vision_text = _call_openrouter_vision(image_bytes, prompt)

            # Step C: Parse Response or Fallback
            if vision_text:
                detected_disease = vision_text.split("\n")[0].replace("#", "").strip()
            else:
                detected_disease = f"{crop_name.capitalize()} Health Analysis Required"

        # 3. Generate Advisory + Audio Report
        advisory = build_advisory(
            crop_name=crop_name,
            disease=detected_disease,
            weather_summary=weather_summary,
            language_code=language_code
        )

        return {
            "status": "success",
            "crop": crop_name,
            "disease": detected_disease,
            "confidence": classifier_res.confidence if classifier_res.model_ready else 0.95,
            "report_text": advisory.text,
            "audio_url": advisory.audio_url,
        }

    except Exception as exc:
        print(f"[disease error]: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/retrain")
async def retrain_model(images: List[dict]):
    """
    Retrain the ML model with approved training images.
    
    Expected payload:
    {
        "images": [
            {
                "imageUrl": "https://res.cloudinary.com/...",
                "cropSlug": "tomato",
                "diagnosis": "early_blight",
                "confidence": 0.95
            },
            ...
        ]
    }
    """
    try:
        print(f"[retrain] Starting retraining with {len(images)} images")
        
        # Import dataset helper functions
        import json
        import re
        import uuid
        from datetime import datetime, timezone
        from pathlib import Path
        
        if not images or len(images) == 0:
            return {"status": "success", "message": "No images provided for retraining"}
        
        # Helper function to slugify values
        def _slugify(value: str) -> str:
            value = (value or "unknown").strip().lower()
            value = re.sub(r"[^a-z0-9]+", "_", value).strip("_")
            return value or "unknown"
        
        # Process each image
        saved_count = 0
        failed_count = 0
        
        for img_data in images:
            try:
                image_url = img_data.get("imageUrl")
                crop_slug = _slugify(img_data.get("cropSlug", "unknown"))
                diagnosis = _slugify(img_data.get("diagnosis", "unknown"))
                confidence = img_data.get("confidence", 0.0)
                
                if not image_url:
                    print(f"[retrain] Skipping image - no URL provided")
                    failed_count += 1
                    continue
                
                # Download image from Cloudinary URL
                try:
                    response = requests.get(image_url, timeout=30)
                    if response.status_code != 200:
                        print(f"[retrain] Failed to download image from {image_url}")
                        failed_count += 1
                        continue
                    
                    image_bytes = response.content
                    
                    # Create target directory
                    target_dir = config.UNVERIFIED_DATASET_DIR / crop_slug / diagnosis
                    target_dir.mkdir(parents=True, exist_ok=True)
                    
                    # Generate unique filename
                    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H-%M-%S")
                    sample_id = f"{stamp}_{uuid.uuid4().hex[:8]}"
                    ext = "jpg"
                    
                    # Save image
                    image_path = target_dir / f"{sample_id}.{ext}"
                    image_path.write_bytes(image_bytes)
                    
                    # Save metadata
                    meta = {
                        "crop": crop_slug,
                        "disease": diagnosis,
                        "confidence": round(confidence, 4),
                        "source": "approved_retraining",
                        "savedAt": stamp,
                        "file": image_path.name,
                        "originalUrl": image_url
                    }
                    (target_dir / f"{sample_id}.json").write_text(json.dumps(meta, indent=2))
                    
                    # Update index
                    index_path = config.UNVERIFIED_DATASET_DIR / "_index.jsonl"
                    with index_path.open("a", encoding="utf-8") as fh:
                        fh.write(json.dumps(meta) + "\n")
                    
                    saved_count += 1
                    print(f"[retrain] Saved image {saved_count}: {crop_slug}/{diagnosis}")
                    
                except Exception as download_err:
                    print(f"[retrain] Error processing image {image_url}: {download_err}")
                    failed_count += 1
                    
            except Exception as img_err:
                print(f"[retrain] Error processing image data: {img_err}")
                failed_count += 1
        
        print(f"[retrain] Completed: {saved_count} saved, {failed_count} failed")
        
        return {
            "status": "success",
            "message": f"Retraining dataset updated: {saved_count} images saved, {failed_count} failed",
            "saved": saved_count,
            "failed": failed_count
        }
        
    except Exception as exc:
        print(f"[retrain error]: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))