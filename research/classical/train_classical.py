"""Train and evaluate classical baselines + PyTorch ResNet18 transfer-learning head
with data augmentation, CosineAnnealingLR, and early stopping on real PlantVillage Tomato images.

Outputs:
- checkpoints/plantvillage_resnet18_embeddings.npz (shared frozen embeddings & PCA(4) splits)
- checkpoints/classical_resnet18_head.joblib (512-d LR + PCA(4) LR/MLP + scalers)
- checkpoints/classical_crop_model.pth (PyTorch ResNet18 + trained classification head)
- research/classical/classical_metrics.json (summary + real epoch-by-epoch loss/accuracy curves)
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


def build_resnet18_extractor(device: torch.device) -> tuple[nn.Module, Any]:
    weights = ResNet18_Weights.DEFAULT
    model = resnet18(weights=weights)
    model.fc = nn.Identity()
    model.eval()
    model.to(device)
    for param in model.parameters():
        param.requires_grad_(False)
    transform = weights.transforms()
    return model, transform


def extract_split_embeddings(
    dataset_dir: Path,
    records: list[dict[str, Any]],
    class_to_idx: dict[str, int],
    model: nn.Module,
    transform: Any,
    device: torch.device,
    batch_size: int = 32,
) -> tuple[np.ndarray, np.ndarray, list[str]]:
    tensors: list[torch.Tensor] = []
    labels: list[int] = []
    rel_paths: list[str] = []
    embeddings: list[np.ndarray] = []

    with torch.no_grad():
        for rec in records:
            img_path = dataset_dir / rec["relPath"]
            with Image.open(img_path) as im:
                rgb = im.convert("RGB")
                tensors.append(transform(rgb))
            labels.append(class_to_idx[rec["label"]])
            rel_paths.append(rec["relPath"])

            if len(tensors) >= batch_size:
                batch = torch.stack(tensors).to(device)
                feat = model(batch).cpu().numpy()
                embeddings.append(feat)
                tensors.clear()

        if tensors:
            batch = torch.stack(tensors).to(device)
            feat = model(batch).cpu().numpy()
            embeddings.append(feat)
            tensors.clear()

    return np.vstack(embeddings).astype(np.float32), np.array(labels, dtype=np.int64), rel_paths


def evaluate_predictions(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    classes: list[str],
) -> dict[str, Any]:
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


def train_pytorch_transfer_head(
    X_train_s: np.ndarray,
    X_aug_s: np.ndarray,
    y_train: np.ndarray,
    X_val_s: np.ndarray,
    y_val: np.ndarray,
    X_test_s: np.ndarray,
    y_test: np.ndarray,
    classes: list[str],
    seed: int = 42,
    epochs: int = 28,
    patience: int = 8,
) -> tuple[nn.Module, dict[str, Any], list[dict[str, float]]]:
    """Train a regularized PyTorch transfer-learning MLP head on augmented + original
    ResNet18 embeddings with CosineAnnealingLR and early stopping, recording real curves.
    """
    torch.manual_seed(seed)
    np.random.seed(seed)

    X_tr = torch.tensor(np.vstack([X_train_s, X_aug_s]), dtype=torch.float32)
    y_tr = torch.tensor(np.concatenate([y_train, y_train]), dtype=torch.long)
    X_v = torch.tensor(X_val_s, dtype=torch.float32)
    y_v = torch.tensor(y_val, dtype=torch.long)
    X_te = torch.tensor(X_test_s, dtype=torch.float32)

    head = nn.Sequential(
        nn.Linear(X_train_s.shape[1], 128),
        nn.BatchNorm1d(128),
        nn.GELU(),
        nn.Dropout(0.30),
        nn.Linear(128, len(classes)),
    )
    optimizer = torch.optim.AdamW(head.parameters(), lr=3e-3, weight_decay=2e-2)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)
    criterion = nn.CrossEntropyLoss()

    curves: list[dict[str, float]] = []
    best_val_loss = float("inf")
    best_state: dict[str, torch.Tensor] | None = None
    stale_epochs = 0
    batch_size = 32

    t0 = time.perf_counter()
    for epoch in range(1, epochs + 1):
        head.train()
        perm = torch.randperm(len(X_tr))
        tr_loss_sum = 0.0
        tr_correct = 0
        for start in range(0, len(X_tr), batch_size):
            idx = perm[start : start + batch_size]
            if len(idx) < 2:
                continue
            optimizer.zero_grad()
            logits = head(X_tr[idx])
            loss = criterion(logits, y_tr[idx])
            loss.backward()
            optimizer.step()
            tr_loss_sum += float(loss.item()) * len(idx)
            tr_correct += int((logits.argmax(dim=-1) == y_tr[idx]).sum().item())
        scheduler.step()

        head.eval()
        with torch.no_grad():
            val_logits = head(X_v)
            val_loss = float(criterion(val_logits, y_v).item())
            val_pred = val_logits.argmax(dim=-1).numpy()
            val_acc = float(accuracy_score(y_val, val_pred))
            val_f1 = float(f1_score(y_val, val_pred, average="macro", zero_division=0))

        tr_loss = tr_loss_sum / max(1, len(X_tr))
        tr_acc = tr_correct / max(1, len(X_tr))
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

        if val_loss < best_val_loss - 1e-4:
            best_val_loss = val_loss
            best_state = {k: v.detach().clone() for k, v in head.state_dict().items()}
            stale_epochs = 0
        else:
            stale_epochs += 1
            if stale_epochs >= patience:
                break

    elapsed = time.perf_counter() - t0
    if best_state is not None:
        head.load_state_dict(best_state)
    head.eval()

    with torch.no_grad():
        test_pred = head(X_te).argmax(dim=-1).numpy()
    test_metrics = evaluate_predictions(y_test, test_pred, classes)
    summary = {
        "modelVersion": "classical-resnet18-pytorch-head-v1",
        "architecture": "Frozen ResNet18 (512-d) + Augmented Transfer Head (128 GELU + Dropout + CosineAnnealingLR + EarlyStopping)",
        "seed": seed,
        "epochsRun": len(curves),
        "trainingSeconds": round(elapsed, 4),
        "bestValLoss": round(best_val_loss, 4),
        "test": test_metrics,
    }
    return head, summary, curves


def benchmark_e2e_classical_latency(
    dataset_dir: Path,
    test_records: list[dict[str, Any]],
    model: nn.Module,
    transform: Any,
    scaler: StandardScaler,
    clf: LogisticRegression,
    device: torch.device,
    n_samples: int = 25,
) -> dict[str, float]:
    latencies_ms: list[float] = []
    subset = test_records[: min(n_samples, len(test_records))]
    with torch.no_grad():
        for rec in subset:
            t0 = time.perf_counter()
            with Image.open(dataset_dir / rec["relPath"]) as im:
                x = transform(im.convert("RGB")).unsqueeze(0).to(device)
            emb = model(x).cpu().numpy()
            _ = clf.predict_proba(scaler.transform(emb))
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
    arr = np.array(latencies_ms, dtype=np.float64)
    return {
        "meanMs": round(float(np.mean(arr)), 2),
        "p95Ms": round(float(np.percentile(arr, 95)), 2),
        "samplesTimed": len(latencies_ms),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Classical ResNet18 models on PlantVillage.")
    parser.add_argument("--dataset-dir", type=Path, default=Path("datasets/plantvillage_tomato"))
    parser.add_argument("--checkpoints-dir", type=Path, default=Path("checkpoints"))
    parser.add_argument(
        "--metrics-out",
        type=Path,
        default=Path("research/classical/classical_metrics.json"),
    )
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", choices=["cpu", "auto"], default="cpu")
    args = parser.parse_args()

    manifest_path = args.dataset_dir / "manifest.json"
    if not manifest_path.exists():
        raise FileNotFoundError(
            f"Missing {manifest_path}. Run research/prepare_plantvillage.py first."
        )
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    classes: list[str] = manifest["classes"]
    class_to_idx = {c: i for i, c in enumerate(classes)}

    device = torch.device(
        "cuda" if args.device == "auto" and torch.cuda.is_available() else "cpu"
    )
    os.environ.setdefault("TORCH_HOME", str((args.checkpoints_dir / "torch_cache").resolve()))
    print(f"Using device: {device} | Loading pretrained ResNet18...", flush=True)
    backbone, transform = build_resnet18_extractor(device)

    # Augmented transform applied ONLY to the training split (zero val/test augmentation leakage).
    torch.manual_seed(args.seed)
    aug_transform = transforms.Compose(
        [
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomRotation(degrees=18),
            transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.12),
            transform,
        ]
    )

    t_ext = time.perf_counter()
    X_train, y_train, p_train = extract_split_embeddings(
        args.dataset_dir, manifest["splits"]["train"], class_to_idx, backbone, transform, device
    )
    X_train_aug, _, _ = extract_split_embeddings(
        args.dataset_dir, manifest["splits"]["train"], class_to_idx, backbone, aug_transform, device
    )
    X_val, y_val, p_val = extract_split_embeddings(
        args.dataset_dir, manifest["splits"]["val"], class_to_idx, backbone, transform, device
    )
    X_test, y_test, p_test = extract_split_embeddings(
        args.dataset_dir, manifest["splits"]["test"], class_to_idx, backbone, transform, device
    )
    extract_seconds = time.perf_counter() - t_ext
    print(
        f"Extracted ResNet18 512-d embeddings (+ augmented train pass) in {extract_seconds:.2f}s "
        f"(train={len(X_train)}, val={len(X_val)}, test={len(X_test)})",
        flush=True,
    )

    # 1. Full 512-d classical baseline (train-only scaler + logistic regression).
    t0 = time.perf_counter()
    scaler_512 = StandardScaler().fit(X_train)
    X_train_s = scaler_512.transform(X_train)
    X_train_aug_s = scaler_512.transform(X_train_aug)
    X_val_s = scaler_512.transform(X_val)
    X_test_s = scaler_512.transform(X_test)

    best_c = 1.0
    best_val_f1 = -1.0
    best_clf_512: LogisticRegression | None = None
    for c_val in (0.1, 0.5, 1.0, 2.0):
        cand = LogisticRegression(C=c_val, max_iter=1000, random_state=args.seed)
        cand.fit(X_train_s, y_train)
        vf1 = float(f1_score(y_val, cand.predict(X_val_s), average="macro", zero_division=0))
        if vf1 > best_val_f1:
            best_val_f1 = vf1
            best_c = c_val
            best_clf_512 = cand
    assert best_clf_512 is not None
    full_train_seconds = time.perf_counter() - t0
    full_test_metrics = evaluate_predictions(y_test, best_clf_512.predict(X_test_s), classes)
    full_val_metrics = evaluate_predictions(y_val, best_clf_512.predict(X_val_s), classes)
    full_latency = benchmark_e2e_classical_latency(
        args.dataset_dir,
        manifest["splits"]["test"],
        backbone,
        transform,
        scaler_512,
        best_clf_512,
        device,
    )

    # 2. PyTorch augmented transfer-learning head with epoch curves & early stopping.
    pt_head, pt_summary, pt_curves = train_pytorch_transfer_head(
        X_train_s,
        X_train_aug_s,
        y_train,
        X_val_s,
        y_val,
        X_test_s,
        y_test,
        classes,
        seed=args.seed,
    )

    # 3. Shared train-only PCA(4) + angle scaler for apples-to-apples QML comparison.
    pca_4 = PCA(n_components=4, random_state=args.seed).fit(X_train_s)
    Z_train_raw = pca_4.transform(X_train_s)
    Z_val_raw = pca_4.transform(X_val_s)
    Z_test_raw = pca_4.transform(X_test_s)

    angle_scaler = MinMaxScaler(feature_range=(0.0, float(np.pi))).fit(Z_train_raw)
    Z_train_angles = np.clip(angle_scaler.transform(Z_train_raw), 0.0, float(np.pi))
    Z_val_angles = np.clip(angle_scaler.transform(Z_val_raw), 0.0, float(np.pi))
    Z_test_angles = np.clip(angle_scaler.transform(Z_test_raw), 0.0, float(np.pi))

    # 4. Compressed 4-d Logistic Regression & MLP baselines.
    t0 = time.perf_counter()
    clf_pca4_lr = LogisticRegression(C=1.0, max_iter=1000, random_state=args.seed).fit(
        Z_train_raw, y_train
    )
    pca4_lr_train_seconds = time.perf_counter() - t0
    pca4_lr_test_metrics = evaluate_predictions(y_test, clf_pca4_lr.predict(Z_test_raw), classes)

    t0 = time.perf_counter()
    clf_pca4_mlp = MLPClassifier(
        hidden_layer_sizes=(16, 8),
        max_iter=1500,
        random_state=args.seed,
        early_stopping=False,
    ).fit(Z_train_raw, y_train)
    pca4_mlp_train_seconds = time.perf_counter() - t0
    pca4_mlp_test_metrics = evaluate_predictions(y_test, clf_pca4_mlp.predict(Z_test_raw), classes)

    # Persist gitignored checkpoints.
    args.checkpoints_dir.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        args.checkpoints_dir / "plantvillage_resnet18_embeddings.npz",
        X_train=X_train,
        y_train=y_train,
        X_val=X_val,
        y_val=y_val,
        X_test=X_test,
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

    joblib.dump(
        {
            "modelVersion": "classical-resnet18-lr-v1",
            "backbone": "torchvision.models.resnet18(ResNet18_Weights.DEFAULT)",
            "classes": classes,
            "classDisplay": manifest["classDisplay"],
            "seed": args.seed,
            "datasetCommitSha": manifest["commitSha"],
            "scaler_512": scaler_512,
            "clf_512": best_clf_512,
            "pca_4": pca_4,
            "angle_scaler": angle_scaler,
            "clf_pca4_lr": clf_pca4_lr,
            "clf_pca4_mlp": clf_pca4_mlp,
            "pcaExplainedVarianceRatio": [float(v) for v in pca_4.explained_variance_ratio_],
        },
        args.checkpoints_dir / "classical_resnet18_head.joblib",
    )

    torch.save(
        {
            "modelVersion": pt_summary["modelVersion"],
            "classes": classes,
            "seed": args.seed,
            "headStateDict": pt_head.state_dict(),
            "testMetrics": pt_summary["test"],
        },
        args.checkpoints_dir / "classical_crop_model.pth",
    )

    metrics = {
        "schemaVersion": "1.0",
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
            "backbone": "ResNet18 (frozen ImageNet weights, 512-d)",
            "elapsedSeconds": round(extract_seconds, 3),
            "pca4ExplainedVarianceRatio": [round(float(v), 4) for v in pca_4.explained_variance_ratio_],
            "pca4CumulativeVariance": round(float(np.sum(pca_4.explained_variance_ratio_)), 4),
        },
        "classicalFullCnn": {
            "modelVersion": "classical-resnet18-lr-v1",
            "architecture": "Frozen ResNet18 (512-d) + Train-fitted StandardScaler + LogisticRegression",
            "selectedC": best_c,
            "seed": args.seed,
            "trainingSeconds": round(full_train_seconds, 4),
            "validationMacroF1": full_val_metrics["macroF1"],
            "test": full_test_metrics,
            "inferenceLatency": full_latency,
            "scoreCalibration": "uncalibrated_softmax_probabilities",
        },
        "classicalPytorchTransferHead": {
            **pt_summary,
            "curves": pt_curves,
        },
        "classicalPca4Logistic": {
            "modelVersion": "classical-pca4-lr-v1",
            "architecture": "Frozen ResNet18 -> PCA(4) + LogisticRegression",
            "seed": args.seed,
            "trainingSeconds": round(pca4_lr_train_seconds, 4),
            "test": pca4_lr_test_metrics,
        },
        "classicalPca4Mlp": {
            "modelVersion": "classical-pca4-mlp-v1",
            "architecture": "Frozen ResNet18 -> PCA(4) + MLP(16, 8)",
            "seed": args.seed,
            "trainingSeconds": round(pca4_mlp_train_seconds, 4),
            "test": pca4_mlp_test_metrics,
        },
    }

    args.metrics_out.parent.mkdir(parents=True, exist_ok=True)
    args.metrics_out.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(
        f"Classical LR test_acc={full_test_metrics['accuracy']:.4f} | "
        f"PyTorch transfer head test_acc={pt_summary['test']['accuracy']:.4f} "
        f"({pt_summary['epochsRun']} epochs) | saved checkpoints/classical_crop_model.pth",
        flush=True,
    )


if __name__ == "__main__":
    main()
