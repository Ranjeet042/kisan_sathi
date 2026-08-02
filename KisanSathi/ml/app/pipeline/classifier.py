"""classifier.py — PyTorch EfficientNet-B0 transfer-learning disease classifier.

Spec item 3: the cropped leaf image is resized to 224x224, normalized with
ImageNet stats, and passed through an EfficientNet-B0 (pretrained backbone +
fine-tuned classification head) to predict a disease class. Confidence below
50% is treated as a clarity error asking for a closer shot, per spec.

Checkpoint format expected at `config.CLASSIFIER_WEIGHTS_PATH`:
    {
        "state_dict": <model.state_dict()>,
        "classes": ["Healthy", "Early_Blight", ...],   # index-aligned with output logits
    }
Produce this by running `ml/training/train_classifier.py` against a labeled
dataset (e.g. PlantVillage) laid out as artifacts/dataset/<class_name>/*.jpg.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

import torch
from torch import nn
from torchvision import models, transforms
from PIL import Image

from app import config

_IMAGENET_MEAN = [0.485, 0.456, 0.406]
_IMAGENET_STD = [0.229, 0.224, 0.225]

_preprocess = transforms.Compose([
    transforms.Resize((config.CLASSIFIER_IMAGE_SIZE, config.CLASSIFIER_IMAGE_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(mean=_IMAGENET_MEAN, std=_IMAGENET_STD),
])


@dataclass
class ClassificationResult:
    disease: str
    confidence: float
    is_confident: bool  # False => caller should surface the "closer shot" clarity error
    top_k: List[dict]
    model_ready: bool  # False => running on an untrained/ImageNet-only head; treat as demo output


class DiseaseClassifier:
    """Thin, testable wrapper around an EfficientNet-B0 transfer-learning model."""

    def __init__(self, weights_path: Optional[str] = None, device: Optional[str] = None):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.weights_path = Path(weights_path or config.CLASSIFIER_WEIGHTS_PATH)
        self.model_ready = False
        self.classes: List[str] = list(config.DEFAULT_DISEASE_CLASSES)
        self.model = self._build_model(num_classes=len(self.classes))
        self._load_weights_if_available()
        self.model.to(self.device)
        self.model.eval()

    def _build_model(self, num_classes: int) -> nn.Module:
        """EfficientNet-B0 with an ImageNet-pretrained backbone and a fresh
        classification head sized to our disease class list (transfer learning)."""
        weights = models.EfficientNet_B0_Weights.IMAGENET1K_V1
        net = models.efficientnet_b0(weights=weights)
        in_features = net.classifier[1].in_features
        net.classifier[1] = nn.Linear(in_features, num_classes)
        return net

    def _load_weights_if_available(self) -> None:
        if not self.weights_path.exists():
            # No fine-tuned checkpoint yet: the head is randomly initialized,
            # so predictions would be meaningless. We flag model_ready=False
            # and the caller (advisory endpoint) surfaces a clear
            # "classifier not trained yet" response instead of a fake result.
            self.model_ready = False
            return
        checkpoint = torch.load(self.weights_path, map_location=self.device)
        classes = checkpoint.get("classes")
        if classes and len(classes) != len(self.classes):
            # Rebuild the head to match the checkpoint's class count exactly.
            self.classes = classes
            self.model = self._build_model(num_classes=len(self.classes))
        self.model.load_state_dict(checkpoint["state_dict"])
        self.model_ready = True

    @torch.no_grad()
    def predict(self, image: Image.Image, top_k: int = 3) -> ClassificationResult:
        tensor = _preprocess(image.convert("RGB")).unsqueeze(0).to(self.device)
        logits = self.model(tensor)
        probs = torch.softmax(logits, dim=1)[0]

        k = min(top_k, len(self.classes))
        top_probs, top_idx = torch.topk(probs, k)
        top_list = [
            {"disease": self.classes[i], "confidence": round(float(p), 4)}
            for p, i in zip(top_probs.tolist(), top_idx.tolist())
        ]

        best_conf = top_list[0]["confidence"]
        best_label = top_list[0]["disease"]

        return ClassificationResult(
            disease=best_label,
            confidence=best_conf,
            is_confident=best_conf >= config.CLASSIFIER_MIN_CONFIDENCE,
            top_k=top_list,
            model_ready=self.model_ready,
        )


_classifier_singleton: Optional[DiseaseClassifier] = None


def get_classifier() -> DiseaseClassifier:
    """Process-wide singleton so the (relatively expensive) EfficientNet-B0
    weights are loaded once, not per-request."""
    global _classifier_singleton
    if _classifier_singleton is None:
        _classifier_singleton = DiseaseClassifier()
    return _classifier_singleton


def classify_leaf(image: Image.Image) -> ClassificationResult:
    return get_classifier().predict(image)
