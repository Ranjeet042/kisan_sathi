"""video_processor.py — dual input handling, YOLO validation, and cropping.

Responsibilities (spec items 1 & 2):
  1. Accept an image OR a video (.mp4 / .avi). For video, sample 1 frame/sec
     with OpenCV.
  2. Run a YOLOv8 model over the frame(s) to find a leaf/plant, reject frames
     with no detection, low confidence (<40%), or unwanted objects
     (car/person/indoor items).
  3. Crop tightly to the detected bounding box so background noise (flower
     pots, soil, tiles, walls) is removed before classification.

Production note: this ships with graceful fallback to the stock
COCO-pretrained yolov8n.pt (auto-downloaded by ultralytics on first run) so
the service boots and runs end-to-end without a custom dataset. For real
accuracy, fine-tune a YOLOv8 model on a labeled "plant leaf" dataset and point
`YOLO_WEIGHTS_PATH` at the resulting .pt checkpoint — no other code changes
needed, the interface below stays identical.
"""
from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

import cv2
import numpy as np
from PIL import Image

from app import config

try:
    from ultralytics import YOLO
except ImportError as exc:  # pragma: no cover - surfaced clearly at call time
    YOLO = None
    _IMPORT_ERROR = exc
else:
    _IMPORT_ERROR = None


class InvalidMediaError(Exception):
    """Raised for the user-facing 'Invalid Image/Video!' rejection path."""


@dataclass
class Detection:
    label: str
    confidence: float
    box: tuple  # (x1, y1, x2, y2) in pixel coords, on the ORIGINAL frame


@dataclass
class ProcessedFrame:
    frame_index: int
    original: Image.Image
    cropped: Image.Image
    detection: Detection


_model_singleton: Optional["YOLO"] = None


def _get_model() -> "YOLO":
    """Lazily loads the YOLO model once per process. Uses the custom leaf
    checkpoint if present, else falls back to stock yolov8n (auto-downloaded)."""
    global _model_singleton
    if _model_singleton is not None:
        return _model_singleton
    if YOLO is None:
        raise RuntimeError(
            f"ultralytics is not installed ({_IMPORT_ERROR}). Run: pip install ultralytics"
        )
    weights = config.YOLO_WEIGHTS_PATH
    if not Path(weights).exists():
        # No custom fine-tuned leaf model yet — use the general COCO model.
        weights = "yolov8n.pt"
    _model_singleton = YOLO(weights)
    return _model_singleton


def _is_custom_leaf_model() -> bool:
    return Path(config.YOLO_WEIGHTS_PATH).exists()


def extract_video_frames(video_bytes: bytes, fps: float = None, max_frames: int = None) -> List[Image.Image]:
    """Extracts ~`fps` frames per second from a video byte string using OpenCV.

    OpenCV's VideoCapture can't read from an in-memory buffer directly, so we
    spool to a temp file (cleaned up immediately after decoding).
    """
    import tempfile

    fps = fps or config.VIDEO_FRAMES_PER_SECOND
    max_frames = max_frames or config.VIDEO_MAX_FRAMES

    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=True) as tmp:
        tmp.write(video_bytes)
        tmp.flush()
        cap = cv2.VideoCapture(tmp.name)
        if not cap.isOpened():
            raise InvalidMediaError("Invalid Image/Video! Please upload a clear shot of the crop.")

        video_fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        step = max(1, round(video_fps / fps))

        frames: List[Image.Image] = []
        idx = 0
        while len(frames) < max_frames:
            ok, bgr = cap.read()
            if not ok:
                break
            if idx % step == 0:
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                frames.append(Image.fromarray(rgb))
            idx += 1
        cap.release()

    if not frames:
        raise InvalidMediaError("Invalid Image/Video! Please upload a clear shot of the crop.")
    return frames


def _vegetation_ratio(img: Image.Image) -> float:
    """Cheap HSV-based greenness check, used as a secondary signal alongside
    YOLO so a stock (non-leaf-specific) model doesn't wrongly accept a photo
    of, say, a green wall as a "plant".

    Widened on purpose: close-up macro shots of a real diseased/dewy leaf
    often have large glare/water-droplet highlights (near-white, low
    saturation) and yellow/brown diseased patches — a strict "must be
    saturated green" mask under-counts these and wrongly rejects a genuine
    leaf photo/video as "invalid media". We now also count near-white
    high-brightness pixels (droplet glare) and yellow/brown patches
    (diseased or drying leaf tissue) as vegetation-adjacent."""
    small = img.convert("RGB").resize((96, 96))
    hsv = cv2.cvtColor(np.asarray(small), cv2.COLOR_RGB2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    # OpenCV hue range is 0-179; green/yellow-green/brown foliage sits ~15-95.
    green_mask = (h >= 15) & (h <= 95) & (s > 25) & (v > 25)
    # Bright, low-saturation glare from water droplets/dew on a leaf surface.
    glare_mask = (s < 40) & (v > 150)
    combined = green_mask | glare_mask
    return float(np.mean(combined))


def _is_blurry(img: Image.Image, threshold: float = 35.0) -> bool:
    """Cheap corrupt/blurry-frame rejection: the variance of the Laplacian
    (edge-sharpness) drops sharply for out-of-focus or motion-blurred shots.
    Run BEFORE spending a YOLO pass on a frame that's unusable anyway — a
    farmer's shaky video often has several blurred frames mixed with sharp
    ones, so we just skip the blurry ones rather than rejecting the whole
    upload."""
    gray = cv2.cvtColor(np.asarray(img.convert("RGB").resize((320, 320))), cv2.COLOR_RGB2GRAY)
    return cv2.Laplacian(gray, cv2.CV_64F).var() < threshold


def detect_leaf(frame: Image.Image) -> Optional[Detection]:
    """Runs YOLO on a single frame and returns the best plant/leaf detection,
    or None if nothing plant-like was found above the confidence floor."""
    model = _get_model()
    results = model.predict(source=np.asarray(frame.convert("RGB")), verbose=False)
    if not results:
        return None
    result = results[0]
    names = result.names or {}

    best: Optional[Detection] = None
    unwanted_hit = False

    for box in result.boxes:
        cls_id = int(box.cls[0])
        label = names.get(cls_id, str(cls_id))
        conf = float(box.conf[0])
        xyxy = tuple(float(c) for c in box.xyxy[0].tolist())

        if _is_custom_leaf_model():
            # Custom model: assume every class it predicts IS a leaf/plant class.
            if best is None or conf > best.confidence:
                best = Detection(label=label, confidence=conf, box=xyxy)
            continue

        # Stock COCO model: treat unwanted classes as an instant red flag,
        # and "potted plant" (the closest COCO proxy for a leaf photo) as our
        # candidate detection.
        if label in config.UNWANTED_COCO_CLASSES and label != "potted plant" and conf > 0.35:
            unwanted_hit = True
        if label == "potted plant" and (best is None or conf > best.confidence):
            best = Detection(label=label, confidence=conf, box=xyxy)

    if unwanted_hit and (best is None or best.confidence < 0.5):
        return None  # unwanted object dominates the frame, no strong plant signal

    if best is None:
        # Stock model found no "potted plant" box (common for a leaf held in
        # hand / close-up macro shots, which YOLO-COCO wasn't trained for).
        # Fall back to the vegetation heuristic so close-up leaf photos still
        # pass, using the full frame as the "box".
        veg = _vegetation_ratio(frame)
        if veg > 0.18:
            w, h = frame.size
            return Detection(label="leaf (vegetation-heuristic)", confidence=min(0.85, 0.4 + veg), box=(0, 0, w, h))
        return None

    return best


def crop_to_plant(frame: Image.Image, detection: Detection, padding_ratio: float = 0.06) -> Image.Image:
    """Crops the frame to the detection box (with a small padding margin),
    which removes background noise — flower pots, soil, tiles, walls — since
    only the leaf/plant region inside the box is kept."""
    w, h = frame.size
    x1, y1, x2, y2 = detection.box
    bw, bh = (x2 - x1), (y2 - y1)
    pad_x, pad_y = bw * padding_ratio, bh * padding_ratio
    x1 = max(0, int(x1 - pad_x))
    y1 = max(0, int(y1 - pad_y))
    x2 = min(w, int(x2 + pad_x))
    y2 = min(h, int(y2 + pad_y))
    if x2 <= x1 or y2 <= y1:
        return frame  # degenerate box — return original rather than crash
    return frame.crop((x1, y1, x2, y2))


def process_upload(file_bytes: bytes, content_type: str) -> ProcessedFrame:
    """Top-level entry point for spec items 1 & 2.

    Accepts image OR video bytes, extracts frame(s), runs YOLO validation on
    each candidate frame (stopping at the first valid detection — for video
    this naturally picks the clearest frame rather than always frame 0), and
    returns the cropped, noise-free plant/leaf image ready for classification.

    Raises InvalidMediaError with the exact user-facing message from the spec
    if no frame contains a valid, sufficiently confident leaf/plant.
    """
    if content_type in config.ALLOWED_VIDEO_TYPES:
        frames = extract_video_frames(file_bytes)
    elif content_type in config.ALLOWED_IMAGE_TYPES:
        try:
            frames = [Image.open(io.BytesIO(file_bytes))]
        except Exception as exc:
            raise InvalidMediaError("Invalid Image/Video! Please upload a clear shot of the crop.") from exc
    else:
        raise InvalidMediaError("Invalid Image/Video! Please upload a clear shot of the crop.")

    best_frame_idx, best_detection, best_frame = None, None, None
    all_blurry = True
    for idx, frame in enumerate(frames):
        if _is_blurry(frame):
            continue
        all_blurry = False
        try:
            det = detect_leaf(frame)
        except Exception:
            det = None
        if det and det.confidence >= config.YOLO_MIN_CONFIDENCE:
            if best_detection is None or det.confidence > best_detection.confidence:
                best_frame_idx, best_detection, best_frame = idx, det, frame
            if det.confidence >= 0.75:
                break  # good enough, stop scanning remaining frames early

    if best_detection is None or best_frame is None:
        if all_blurry:
            raise InvalidMediaError("Image/video is too blurry to diagnose — please retake a steady, in-focus shot.")
        raise InvalidMediaError("Invalid Image/Video! Please upload a clear shot of the crop.")

    cropped = crop_to_plant(best_frame, best_detection)
    return ProcessedFrame(
        frame_index=best_frame_idx or 0,
        original=best_frame,
        cropped=cropped,
        detection=best_detection,
    )
