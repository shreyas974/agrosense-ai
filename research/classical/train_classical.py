"""Fine-tune ResNet18 (layer4 + classification head) and classical baselines on
deduplicated real PlantVillage Tomato images with strict train/val/test isolation.

Leakage controls:
- Near-duplicates removed via 64-bit dHash + SHA-256 BEFORE splitting.
- Data augmentation applied ONLY to the training split.
- StandardScaler, PCA(4), angle scaling, and early-stopping checkpoint selection
  use train/val ONLY; the held-out test set is untouched until final evaluation.
"""

from __future__ import annotations

import argparse
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import torch
import torch.nn as nn
from PIL import Image
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import MinMaxScaler, StandardScaler
from torchvision import transforms
from torchvision.models import ResNet18_Weights, resnet18


def build_split_resnet18(num_classes: int, device: torch.device):
    weights = ResNet18_Weights.DEFAULT
    model = resnet18(weights=weights)
    model.fc = nn.Sequential(nn.Dropout(0.30), nn.Linear(512, num_classes))
    for name, param in model.named_parameters():
        # Freeze conv1..layer3; fine-tune layer4 + fc cleanly on PlantVillage Tomato.
        param.requires_grad_(name.startswith("layer4.") or name.startswith("fc."))
    model.to(device)
    return model, weights.transforms()


def extract_layer3_features(
    dataset_dir: Path,
    records: list[dict[str, Any]],
    class_to_idx: dict[str, int],
    model: nn.Module,
    transform: Any,
    device: torch.device,
    batch_size: int = 32,
) -> tuple[torch.Tensor, np.ndarray, list[str]]:
    """Run frozen conv1..layer3 once so layer4 fine-tuning is ~20x faster on CPU."""
    model.eval()
    stem = nn.Sequential(
        model.conv1,
        model.bn1,
        model.relu,
        model.maxpool,
        model.layer1,
        model.layer2,
        model.layer3,
    )
    stem.eval()

    chunks: list[torch.Tensor] = []
    tensors: list[torch.Tensor] = []
    labels: list[int] = []
    rel_paths: list[str] = []

    with torch.no_grad():
        for rec in records:
            with Image.open(dataset_dir / rec["relPath"]) as im:
                tensors.append(transform(im.convert("RGB")))
            labels.append(class_to_idx[rec["label"]])
            rel_paths.append(rec["relPath"])
            if len(tensors) >= batch_size:
                fmap = stem(torch.stack(tensors).to(device)).cpu()
                chunks.append(fmap)
                tensors.clear()
        if tensors:
            fmap = stem(torch.stack(tensors).to(device)).cpu()
            chunks.append(fmap)
            tensors.clear()

    return torch.cat(chunks, dim=0), np.array(labels, dtype=np.int64), rel_paths


def evaluate_predictions(y_true: np.ndarray, y_pred: np.ndarray, classes: list[str]) -> dict[str, Any]:
    report = classification_report(
        y_true,
        y_pred,
        labels=list(range(len(classes))),
        target_names=classes,
        output_dict=True,
        zero_division=0,
    )
    cm = confusion_matrix(y_true, y_pred, labels=list(range(len(classes)))).tolist()
    per_class = {
        cls: {
            "precision": round(float(report[cls]["precision"]), 4),
            "recall": round(float(report[cls]["recall"]), 4),
            "f1": round(float(report[cls]["f1-score"]), 4),
            "support": int(report[cls]["support"]),
        }
        for cls in classes
    }
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "macroF1": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "perClass": per_class,
        "confusionMatrix": cm,
        "testSamples": int(len(y_true)),
    }


def forward_layer4_and_fc(model: nn.Module, fmap: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
    h = model.layer4(fmap)
    emb = torch.flatten(model.avgpool(h), 1)
    logits = model.fc(emb)
    return emb, logits


def extract_512_from_layer3(model: nn.Module, fmaps: torch.Tensor, device: torch.device, batch_size: int = 64) -> tuple[np.ndarray, np.ndarray]:
    model.eval()
    embs: list[np.ndarray] = []
    preds: list[np.ndarray] = []
    with torch.no_grad():
        for start in range(0, len(fmaps), batch_size):
            batch = fmaps[start : start + batch_size].to(device)
            emb, logits = forward_layer4_and_fc(model, batch)
            embs.append(emb.cpu().numpy())
            preds.append(logits.argmax(dim=-1).cpu().numpy())
    return np.vstack(embs).astype(np.float32), np.concatenate(preds)


def benchmark_e2e_latency(
    dataset_dir: Path,
    test_records: list[dict[str, Any]],
    model: nn.Module,
    transform: Any,
    device: torch.device,
    n_samples: int = 25,
) -> dict[str, float]:
    model.eval()
    latencies_ms: list[float] = []
    subset = test_records[: min(n_samples, len(test_records))]
    with torch.no_grad():
        for rec in subset:
            t0 = time.perf_counter()
            with Image.open(dataset_dir / rec["relPath"]) as im:
                x = transform(im.convert("RGB")).unsqueeze(0).to(device)
            _ = torch.softmax(model(x), dim=-1)
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
    arr = np.array(latencies_ms, dtype=np.float64)
    return {
        "meanMs": round(float(np.mean(arr)), 2),
        "p95Ms": round(float(np.percentile(arr, 95)), 2),
        "samplesTimed": len(latencies_ms),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune ResNet18 layer4 on PlantVillage Tomato.")
    parser.add_argument("--dataset-dir", type=Path, default=Path("datasets/plantvillage_tomato"))
    parser.add_argument("--checkpoints-dir", type=Path, default=Path("checkpoints"))
    parser.add_argument("--metrics-out", type=Path, default=Path("research/classical/classical_metrics.json"))
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--epochs", type=int, default=16)
    parser.add_argument("--patience", type=int, default=5)
    parser.add_argument("--device", choices=["cpu", "auto"], default="cpu")
    args = parser.parse_args()

    torch.manual_seed(args.seed)
    np.random.seed(args.seed)

    manifest_path = args.dataset_dir / "manifest.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"Missing {manifest_path}. Run research/prepare_plantvillage.py first.")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    classes: list[str] = manifest["classes"]
    class_to_idx = {c: i for i, c in enumerate(classes)}

    device = torch.device("cuda" if args.device == "auto" and torch.cuda.is_available() else "cpu")
    os.environ.setdefault("TORCH_HOME", str((args.checkpoints_dir / "torch_cache").resolve()))
    print(f"Device={device} | Loading ResNet18 for layer4 fine-tuning...", flush=True)
    model, base_transform = build_split_resnet18(num_classes=len(classes), device=device)

    # Train-only augmentation pass (zero augmentation on validation or test).
    aug_transform = transforms.Compose(
        [
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomVerticalFlip(p=0.2),
            transforms.RandomRotation(degrees=20),
            transforms.ColorJitter(brightness=0.18, contrast=0.18, saturation=0.14),
            base_transform,
        ]
    )

    t_ext = time.perf_counter()
    F_train_orig, y_train, p_train = extract_layer3_features(
        args.dataset_dir, manifest["splits"]["train"], class_to_idx, model, base_transform, device
    )
    F_train_aug, _, _ = extract_layer3_features(
        args.dataset_dir, manifest["splits"]["train"], class_to_idx, model, aug_transform, device
    )
    F_val, y_val, p_val = extract_layer3_features(
        args.dataset_dir, manifest["splits"]["val"], class_to_idx, model, base_transform, device
    )
    F_test, y_test, p_test = extract_layer3_features(
        args.dataset_dir, manifest["splits"]["test"], class_to_idx, model, base_transform, device
    )
    extract_seconds = time.perf_counter() - t_ext
    print(
        f"Cached layer3 feature maps in {extract_seconds:.2f}s "
        f"(train={len(y_train)}x2, val={len(y_val)}, test={len(y_test)})",
        flush=True,
    )

    F_tr_all = torch.cat([F_train_orig, F_train_aug], dim=0)
    y_tr_all = torch.tensor(np.concatenate([y_train, y_train]), dtype=torch.long)
    y_val_t = torch.tensor(y_val, dtype=torch.long)

    trainable_params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(trainable_params, lr=4e-4, weight_decay=2e-2)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)
    criterion = nn.CrossEntropyLoss(label_smoothing=0.05)

    curves: list[dict[str, float]] = []
    best_val_f1 = -1.0
    best_val_loss = float("inf")
    best_state: dict[str, torch.Tensor] | None = None
    stale = 0
    batch_size = 32

    t_ft = time.perf_counter()
    for epoch in range(1, args.epochs + 1):
        model.train()
        # Keep frozen stem in eval mode; only layer4 + fc train.
        model.conv1.eval(); model.bn1.eval(); model.layer1.eval(); model.layer2.eval(); model.layer3.eval()
        perm = torch.randperm(len(F_tr_all))
        tr_loss_sum = 0.0
        tr_correct = 0

        for start in range(0, len(F_tr_all), batch_size):
            idx = perm[start : start + batch_size]
            if len(idx) < 2:
                continue
            xb = F_tr_all[idx].to(device)
            yb = y_tr_all[idx].to(device)
            optimizer.zero_grad()
            _, logits = forward_layer4_and_fc(model, xb)
            loss = criterion(logits, yb)
            loss.backward()
            optimizer.step()
            tr_loss_sum += float(loss.item()) * len(idx)
            tr_correct += int((logits.argmax(dim=-1) == yb).sum().item())
        scheduler.step()

        model.eval()
        val_logits_list: list[torch.Tensor] = []
        with torch.no_grad():
            for start in range(0, len(F_val), 64):
                _, vl = forward_layer4_and_fc(model, F_val[start : start + 64].to(device))
                val_logits_list.append(vl.cpu())
        val_logits = torch.cat(val_logits_list, dim=0)
        val_loss = float(criterion(val_logits, y_val_t).item())
        val_pred = val_logits.argmax(dim=-1).numpy()
        val_acc = float(accuracy_score(y_val, val_pred))
        val_f1 = float(f1_score(y_val, val_pred, average="macro", zero_division=0))

        tr_loss = tr_loss_sum / max(1, len(F_tr_all))
        tr_acc = tr_correct / max(1, len(F_tr_all))
        curves.append(
            {
                "epoch": epoch,
                "trainLoss": round(tr_loss, 4),
                "valLoss": round(val_loss, 4),
                "trainAcc": round(tr_acc, 4),
                "valAcc": round(val_acc, 4),
                "valMacroF1": round(val_f1, 4),
            }
        )
        print(
            f"  epoch {epoch:02d}/{args.epochs}: tr_loss={tr_loss:.4f} tr_acc={tr_acc:.4f} "
            f"val_loss={val_loss:.4f} val_acc={val_acc:.4f} val_f1={val_f1:.4f}",
            flush=True,
        )

        if val_f1 > best_val_f1 + 1e-4 or (abs(val_f1 - best_val_f1) <= 1e-4 and val_loss < best_val_loss):
            best_val_f1 = val_f1
            best_val_loss = val_loss
            best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
            stale = 0
        else:
            stale += 1
            if stale >= args.patience:
                print(f"  Early stopping triggered at epoch {epoch}", flush=True)
                break

    ft_seconds = time.perf_counter() - t_ft
    if best_state is not None:
        model.load_state_dict(best_state)
    model.eval()

    # Extract fine-tuned 512-d embeddings & untouched held-out test predictions.
    X_train, _ = extract_512_from_layer3(model, F_train_orig, device)
    X_train_aug, _ = extract_512_from_layer3(model, F_train_aug, device)
    X_val, _ = extract_512_from_layer3(model, F_val, device)
    X_test, y_test_pred_cnn = extract_512_from_layer3(model, F_test, device)

    cnn_test_metrics = evaluate_predictions(y_test, y_test_pred_cnn, classes)
    cnn_latency = benchmark_e2e_latency(args.dataset_dir, manifest["splits"]["test"], model, base_transform, device)

    # Train-only StandardScaler + LogisticRegression + PCA(4) baselines for apples-to-apples reporting.
    scaler_512 = StandardScaler().fit(X_train)
    X_train_s = scaler_512.transform(X_train)
    X_train_aug_s = scaler_512.transform(X_train_aug)
    X_val_s = scaler_512.transform(X_val)
    X_test_s = scaler_512.transform(X_test)

    t0 = time.perf_counter()
    clf_512 = LogisticRegression(C=0.5, max_iter=1000, random_state=args.seed).fit(X_train_s, y_train)
    lr512_seconds = time.perf_counter() - t0
    lr512_test_metrics = evaluate_predictions(y_test, clf_512.predict(X_test_s), classes)

    pca_4 = PCA(n_components=4, random_state=args.seed).fit(X_train_s)
    Z_train_raw = pca_4.transform(X_train_s)
    Z_val_raw = pca_4.transform(X_val_s)
    Z_test_raw = pca_4.transform(X_test_s)

    angle_scaler = MinMaxScaler(feature_range=(0.0, float(np.pi))).fit(Z_train_raw)
    Z_train_angles = np.clip(angle_scaler.transform(Z_train_raw), 0.0, float(np.pi))
    Z_val_angles = np.clip(angle_scaler.transform(Z_val_raw), 0.0, float(np.pi))
    Z_test_angles = np.clip(angle_scaler.transform(Z_test_raw), 0.0, float(np.pi))

    t0 = time.perf_counter()
    clf_pca4_lr = LogisticRegression(C=1.0, max_iter=1000, random_state=args.seed).fit(Z_train_raw, y_train)
    pca4_lr_seconds = time.perf_counter() - t0
    pca4_lr_test = evaluate_predictions(y_test, clf_pca4_lr.predict(Z_test_raw), classes)

    t0 = time.perf_counter()
    clf_pca4_mlp = MLPClassifier(hidden_layer_sizes=(16, 8), max_iter=1500, random_state=args.seed).fit(Z_train_raw, y_train)
    pca4_mlp_seconds = time.perf_counter() - t0
    pca4_mlp_test = evaluate_predictions(y_test, clf_pca4_mlp.predict(Z_test_raw), classes)

    # Save gitignored checkpoints.
    args.checkpoints_dir.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "modelVersion": "classical-resnet18-finetuned-v2",
            "backbone": "resnet18_layer4_finetuned",
            "classes": classes,
            "classDisplay": manifest["classDisplay"],
            "seed": args.seed,
            "datasetCommitSha": manifest["commitSha"],
            "stateDict": model.state_dict(),
            "testMetrics": cnn_test_metrics,
        },
        args.checkpoints_dir / "classical_crop_model.pth",
    )

    joblib.dump(
        {
            "modelVersion": "classical-resnet18-finetuned-v2",
            "backbone": "resnet18_layer4_finetuned",
            "classes": classes,
            "classDisplay": manifest["classDisplay"],
            "seed": args.seed,
            "datasetCommitSha": manifest["commitSha"],
            "scaler_512": scaler_512,
            "clf_512": clf_512,
            "pca_4": pca_4,
            "angle_scaler": angle_scaler,
            "clf_pca4_lr": clf_pca4_lr,
            "clf_pca4_mlp": clf_pca4_mlp,
            "pcaExplainedVarianceRatio": [float(v) for v in pca_4.explained_variance_ratio_],
        },
        args.checkpoints_dir / "classical_resnet18_head.joblib",
    )

    np.savez_compressed(
        args.checkpoints_dir / "plantvillage_resnet18_embeddings.npz",
        X_train=X_train,
        X_train_s=X_train_s,
        X_train_aug_s=X_train_aug_s,
        y_train=y_train,
        X_val=X_val,
        X_val_s=X_val_s,
        y_val=y_val,
        X_test=X_test,
        X_test_s=X_test_s,
        y_test=y_test,
        Z_train_raw=Z_train_raw,
        Z_val_raw=Z_val_raw,
        Z_test_raw=Z_test_raw,
        Z_train_angles=Z_train_angles,
        Z_val_angles=Z_val_angles,
        Z_test_angles=Z_test_angles,
        p_train=np.array(p_train),
        p_val=np.array(p_val),
        p_test=np.array(p_test),
        classes=np.array(classes),
    )

    metrics = {
        "schemaVersion": "2.0",
        "evaluatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "device": str(device),
        "dataset": {
            "name": manifest["datasetName"],
            "sourceRepository": manifest["sourceRepository"],
            "commitSha": manifest["commitSha"],
            "license": manifest["license"],
            "nearDuplicatesRemoved": manifest["nearDuplicatesRemoved"],
            "totals": manifest["totals"],
            "splitCounts": manifest["splitCounts"],
            "classes": classes,
        },
        "embeddingExtraction": {
            "backbone": "ResNet18 (layer4 + fc fine-tuned on PlantVillage Tomato train split, 512-d)",
            "elapsedSeconds": round(extract_seconds, 3),
            "pca4ExplainedVarianceRatio": [round(float(v), 4) for v in pca_4.explained_variance_ratio_],
            "pca4CumulativeVariance": round(float(np.sum(pca_4.explained_variance_ratio_)), 4),
        },
        "classicalFullCnn": {
            "modelVersion": "classical-resnet18-finetuned-v2",
            "architecture": "Fine-Tuned ResNet18 (layer4 + Dropout + Linear, label smoothing, CosineAnnealingLR)",
            "seed": args.seed,
            "epochsRun": len(curves),
            "trainingSeconds": round(ft_seconds, 3),
            "validationMacroF1": round(best_val_f1, 4),
            "test": cnn_test_metrics,
            "inferenceLatency": cnn_latency,
            "scoreCalibration": "uncalibrated_softmax_probabilities",
        },
        "classicalPytorchTransferHead": {
            "modelVersion": "classical-resnet18-finetuned-v2",
            "architecture": "Fine-Tuned ResNet18 (layer4 + fc) with train-only augmentation & early stopping",
            "seed": args.seed,
            "epochsRun": len(curves),
            "trainingSeconds": round(ft_seconds, 3),
            "bestValLoss": round(best_val_loss, 4),
            "test": cnn_test_metrics,
            "curves": curves,
        },
        "classicalLinear512": {
            "modelVersion": "classical-resnet18-lr-v2",
            "trainingSeconds": round(lr512_seconds, 4),
            "test": lr512_test_metrics,
        },
        "classicalPca4Logistic": {
            "modelVersion": "classical-pca4-lr-v2",
            "architecture": "Fine-Tuned ResNet18 -> PCA(4) + LogisticRegression",
            "seed": args.seed,
            "trainingSeconds": round(pca4_lr_seconds, 4),
            "test": pca4_lr_test,
        },
        "classicalPca4Mlp": {
            "modelVersion": "classical-pca4-mlp-v2",
            "architecture": "Fine-Tuned ResNet18 -> PCA(4) + MLP(16, 8)",
            "seed": args.seed,
            "trainingSeconds": round(pca4_mlp_seconds, 4),
            "test": pca4_mlp_test,
        },
    }

    args.metrics_out.parent.mkdir(parents=True, exist_ok=True)
    args.metrics_out.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(
        f"DONE Classical Fine-Tuned ResNet18: test_acc={cnn_test_metrics['accuracy']:.4f}, "
        f"test_macro_f1={cnn_test_metrics['macroF1']:.4f} (n={cnn_test_metrics['testSamples']}, "
        f"mean_latency={cnn_latency['meanMs']} ms) | PCA-4 LR={pca4_lr_test['accuracy']:.4f}",
        flush=True,
    )


if __name__ == "__main__":
    main()
