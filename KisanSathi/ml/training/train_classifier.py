"""train_classifier.py — fine-tune EfficientNet-B0 on a labeled leaf-disease dataset.

This produces the checkpoint `app/pipeline/classifier.py` expects at
CLASSIFIER_WEIGHTS_PATH. Without running this against real labeled data
(e.g. PlantVillage: https://www.kaggle.com/datasets/emmarex/plantdisease, or
your own farmer-submitted, expert-labeled photos), /disease/analyze will
correctly refuse to return predictions (HTTP 503) rather than guess.

Expected dataset layout (torchvision ImageFolder convention):

    artifacts/dataset/
        Healthy/            *.jpg
        Early_Blight/       *.jpg
        Late_Blight/        *.jpg
        Powdery_Mildew/     *.jpg
        ...

Usage:
    cd ml
    python -m training.train_classifier --data-dir artifacts/dataset --epochs 15

Notes:
  - Backbone is frozen for the first `--freeze-epochs` epochs (train only the
    new classification head), then unfrozen for full fine-tuning — the
    standard transfer-learning recipe for a small/medium dataset.
  - Splits data 85/15 train/val automatically if no separate val folder exists.
  - Saves the BEST checkpoint (by val accuracy) to disk IMMEDIATELY after
    every epoch that improves on the previous best — not just at the very
    end of training. This means that if the session/kernel dies partway
    through a long run (disconnect, timeout, crash), you keep the best
    checkpoint seen so far on disk instead of losing all progress.
  - Uses inverse-frequency class weighting in the loss so that rare classes
    (e.g. a class with only 40 images) aren't drowned out by common classes
    (e.g. a class with 8000+ images) in a merged, multi-source dataset.
  - Scans the dataset directory only ONCE (single ImageFolder, transform=None)
    and applies train/eval transforms lazily via TransformedSubset — avoids
    doubling startup time on large, symlink-heavy merged datasets where a
    directory scan alone can take several minutes.
"""
from __future__ import annotations

import argparse
import copy
import json
from collections import Counter
from pathlib import Path

import numpy as np
import torch
from torch import nn, optim
from torch.utils.data import DataLoader, Dataset, random_split
from torchvision import datasets, models, transforms

IMAGE_SIZE = 224
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


class TransformedSubset(Dataset):
    def __init__(self, subset, transform):
        self.subset = subset
        self.transform = transform

    def __getitem__(self, idx):
        x, y = self.subset[idx]
        if self.transform is not None:
            x = self.transform(x)
        return x, y

    def __len__(self):
        return len(self.subset)


def build_dataloaders(data_dir: Path, batch_size: int, val_split: float = 0.15):
    train_tf = transforms.Compose([
        transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(15),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])

    full = datasets.ImageFolder(str(data_dir))
    n_val = int(len(full) * val_split)
    n_train = len(full) - n_val
    train_subset, val_subset = random_split(full, [n_train, n_val], generator=torch.Generator().manual_seed(42))

    train_ds = TransformedSubset(train_subset, train_tf)
    val_ds = TransformedSubset(val_subset, eval_tf)

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, num_workers=4, pin_memory=True, persistent_workers=True)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False, num_workers=4, pin_memory=True, persistent_workers=True)
    return train_loader, val_loader, full


def compute_class_weights(full_dataset: datasets.ImageFolder, device: str) -> torch.Tensor:
    num_classes = len(full_dataset.classes)
    label_counts = Counter(full_dataset.targets)
    counts = np.array([label_counts.get(i, 0) for i in range(num_classes)], dtype=np.float32)
    counts = np.clip(counts, a_min=1, a_max=None)
    weights = 1.0 / counts
    weights = weights / weights.mean()
    return torch.tensor(weights, dtype=torch.float32).to(device)


def build_model(num_classes: int) -> nn.Module:
    weights = models.EfficientNet_B0_Weights.IMAGENET1K_V1
    net = models.efficientnet_b0(weights=weights)
    in_features = net.classifier[1].in_features
    net.classifier[1] = nn.Linear(in_features, num_classes)
    return net


def set_backbone_trainable(model: nn.Module, trainable: bool) -> None:
    for name, param in model.named_parameters():
        if not name.startswith("classifier"):
            param.requires_grad = trainable


def run_epoch(model, loader, device, criterion, optimizer=None):
    is_train = optimizer is not None
    model.train(is_train)
    total_loss, correct, total = 0.0, 0, 0
    for images, labels in loader:
        images, labels = images.to(device), labels.to(device)
        with torch.set_grad_enabled(is_train):
            outputs = model(images)
            loss = criterion(outputs, labels)
            if is_train:
                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
        total_loss += loss.item() * images.size(0)
        correct += (outputs.argmax(1) == labels).sum().item()
        total += images.size(0)
    return total_loss / total, correct / total


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", default="artifacts/dataset")
    parser.add_argument("--out", default="artifacts/disease_classifier.pt")
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--freeze-epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-3)
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    if not data_dir.exists():
        raise SystemExit(f"Dataset dir '{data_dir}' not found.")

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}")

    train_loader, val_loader, full_dataset = build_dataloaders(data_dir, args.batch_size)
    classes = full_dataset.classes
    print(f"Classes ({len(classes)}): {classes}")

    class_weights = compute_class_weights(full_dataset, device)
    print(f"Class weights range: {class_weights.min().item():.3f} to {class_weights.max().item():.3f}")

    model = build_model(num_classes=len(classes)).to(device)
    criterion = nn.CrossEntropyLoss(weight=class_weights)

    best_acc = 0.0

    for epoch in range(args.epochs):
        set_backbone_trainable(model, trainable=epoch >= args.freeze_epochs)
        params = [p for p in model.parameters() if p.requires_grad]
        optimizer = optim.Adam(params, lr=args.lr if epoch < args.freeze_epochs else args.lr / 10)

        train_loss, train_acc = run_epoch(model, train_loader, device, criterion, optimizer)
        val_loss, val_acc = run_epoch(model, val_loader, device, criterion, optimizer=None)
        print(f"epoch {epoch+1}/{args.epochs}  train_loss={train_loss:.4f} train_acc={train_acc:.3f}  val_loss={val_loss:.4f} val_acc={val_acc:.3f}")

        if val_acc > best_acc:
            best_acc = val_acc
            torch.save({"state_dict": model.state_dict(), "classes": classes}, out_path)
            out_path.with_suffix(".labels.json").write_text(json.dumps(classes, indent=2, ensure_ascii=False))
            print(f"  -> new best (val_acc={best_acc:.3f}), checkpoint saved to {out_path}")

    print(f"Training complete. Best checkpoint saved (val_acc={best_acc:.3f}) at {out_path}")


if __name__ == "__main__":
    main()