"""Train and evaluate a 4-Qubit PennyLane Entangled Data-Re-Uploading Variational
Quantum Classifier (Pérez-Salinas et al. Universal Quantum Classifier) over
train-fitted PCA(4) features from PlantVillage Tomato ResNet18 embeddings.

Strictly follows TEAM-RULEBOOK Section 10:
- Uses the exact same train-fitted StandardScaler + PCA(4) + [0, pi] angle scaling
  and exact same train/val/test splits (n_test=207) as the classical baselines.
- 84 trainable parameters total (48 quantum scaling/rotation angles + 36 readout
  params over 4 single-qubit PauliZ + 4 two-qubit PauliZ⊗PauliZ entanglement
  observables), compared to 260 params in PCA-4 MLP and 8.4M in ResNet18 layer4+fc.
- Multi-seed comparison (seeds 42, 101, 2026); best model selected strictly on
  VALIDATION macro F1. Test split remains untouched until final evaluation.
- Reports honest, exact measured results on default.qubit without claiming
  unproven quantum hardware supremacy.
"""

from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pennylane as qml
import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score

N_QUBITS = 4
N_LAYERS = 4
N_OBSERVABLES = 8  # 4x Z_i + 4x (Z_i @ Z_{(i+1)%4})


def build_entangled_reuploading_qnode(n_qubits: int = N_QUBITS, n_layers: int = N_LAYERS):
    dev = qml.device("default.qubit", wires=n_qubits)

    @qml.qnode(dev, interface="torch", diff_method="backprop")
    def circuit(inputs: torch.Tensor, scale_w: torch.Tensor, rot_w: torch.Tensor):
        for layer in range(n_layers):
            for q in range(n_qubits):
                qml.RY(scale_w[layer, q] * inputs[..., q] + rot_w[layer, q, 0], wires=q)
                qml.RZ(rot_w[layer, q, 1], wires=q)
            for q in range(n_qubits):
                qml.CNOT(wires=[q, (q + 1) % n_qubits])
        singles = [qml.expval(qml.PauliZ(q)) for q in range(n_qubits)]
        pairs = [qml.expval(qml.PauliZ(q) @ qml.PauliZ((q + 1) % n_qubits)) for q in range(n_qubits)]
        return singles + pairs

    return circuit


class EntangledDataReuploadingVQC(nn.Module):
    """4-qubit PennyLane Entangled Data-Re-Uploading VQC (84 trainable params)."""

    def __init__(self, num_classes: int, n_qubits: int = N_QUBITS, n_layers: int = N_LAYERS):
        super().__init__()
        self.num_classes = num_classes
        self.n_qubits = n_qubits
        self.n_layers = n_layers
        self.qnode = build_entangled_reuploading_qnode(n_qubits=n_qubits, n_layers=n_layers)
        self.scale_w = nn.Parameter(torch.ones(n_layers, n_qubits) + torch.empty(n_layers, n_qubits).uniform_(-0.1, 0.1))
        self.rot_w = nn.Parameter(torch.empty(n_layers, n_qubits, 2).uniform_(-0.25, 0.25))
        self.readout = nn.Linear(n_qubits * 2, num_classes)

    def forward(self, x_angles: torch.Tensor) -> torch.Tensor:
        q_out = self.qnode(x_angles, self.scale_w, self.rot_w)
        q_tensor = torch.stack(q_out, dim=-1).to(dtype=torch.float32)
        return self.readout(q_tensor)


def evaluate_model(model: nn.Module, Z_angles: np.ndarray, y_true: np.ndarray, classes: list[str]) -> dict[str, Any]:
    model.eval()
    with torch.no_grad():
        logits = model(torch.tensor(Z_angles, dtype=torch.float32))
        y_pred = torch.argmax(logits, dim=-1).cpu().numpy()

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


def train_single_seed(
    seed: int,
    Z_train: np.ndarray,
    y_train: np.ndarray,
    Z_val: np.ndarray,
    y_val: np.ndarray,
    Z_test: np.ndarray,
    y_test: np.ndarray,
    classes: list[str],
    epochs: int,
    lr: float,
    batch_size: int,
) -> tuple[EntangledDataReuploadingVQC, dict[str, Any]]:
    torch.manual_seed(seed)
    np.random.seed(seed)

    model = EntangledDataReuploadingVQC(num_classes=len(classes))
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=2e-3)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)
    criterion = nn.CrossEntropyLoss(label_smoothing=0.04)

    X_tr = torch.tensor(Z_train, dtype=torch.float32)
    y_tr = torch.tensor(y_train, dtype=torch.long)
    X_v = torch.tensor(Z_val, dtype=torch.float32)
    y_v = torch.tensor(y_val, dtype=torch.long)

    t0 = time.perf_counter()
    best_val_f1 = -1.0
    best_val_loss = float("inf")
    best_state: dict[str, torch.Tensor] | None = None
    curves: list[dict[str, float]] = []

    for epoch in range(1, epochs + 1):
        model.train()
        perm = torch.randperm(len(X_tr))
        tr_loss_sum = 0.0
        tr_correct = 0
        for start in range(0, len(X_tr), batch_size):
            idx = perm[start : start + batch_size]
            xb = torch.clamp(X_tr[idx] + 0.025 * torch.randn_like(X_tr[idx]), 0.0, float(np.pi))
            optimizer.zero_grad()
            logits = model(xb)
            loss = criterion(logits, y_tr[idx])
            loss.backward()
            optimizer.step()
            tr_loss_sum += float(loss.item()) * len(idx)
            tr_correct += int((logits.argmax(dim=-1) == y_tr[idx]).sum().item())
        scheduler.step()

        model.eval()
        with torch.no_grad():
            val_loss = float(criterion(model(X_v), y_v).item())
        val_metrics = evaluate_model(model, Z_val, y_val, classes)
        curves.append(
            {
                "epoch": epoch,
                "trainLoss": round(tr_loss_sum / max(1, len(X_tr)), 4),
                "valLoss": round(val_loss, 4),
                "trainAcc": round(tr_correct / max(1, len(X_tr)), 4),
                "valAcc": val_metrics["accuracy"],
                "valMacroF1": val_metrics["macroF1"],
            }
        )
        if val_metrics["macroF1"] > best_val_f1 + 1e-4 or (
            abs(val_metrics["macroF1"] - best_val_f1) <= 1e-4 and val_loss < best_val_loss
        ):
            best_val_f1 = val_metrics["macroF1"]
            best_val_loss = val_loss
            best_state = {k: v.detach().clone() for k, v in model.state_dict().items()}

    train_seconds = time.perf_counter() - t0
    if best_state is not None:
        model.load_state_dict(best_state)

    final_val = evaluate_model(model, Z_val, y_val, classes)
    final_test = evaluate_model(model, Z_test, y_test, classes)

    return model, {
        "seed": seed,
        "trainingSeconds": round(train_seconds, 3),
        "validationAccuracy": final_val["accuracy"],
        "validationMacroF1": final_val["macroF1"],
        "test": final_test,
        "curves": curves,
    }


def inspect_circuit_specs(model: EntangledDataReuploadingVQC) -> dict[str, Any]:
    sample_angles = torch.zeros(model.n_qubits, dtype=torch.float32)
    info = qml.specs(model.qnode)(sample_angles, model.scale_w.detach(), model.rot_w.detach())
    resources = info.get("resources")
    depth = getattr(resources, "depth", None) if resources is not None else info.get("depth")
    num_gates = getattr(resources, "num_gates", None) if resources is not None else info.get("num_operations")
    return {
        "backend": "pennylane.default.qubit (classical statevector simulator)",
        "pennylaneVersion": qml.__version__,
        "nQubits": model.n_qubits,
        "nLayers": model.n_layers,
        "encoding": "Trainable Data Re-Uploading RY(alpha * x + theta) + RZ(phi) on train-fitted PCA(4)",
        "ansatz": "4x Entangled Data Re-Uploading layers (RY/RZ + cyclic CNOT ring)",
        "measurement": "8 quantum observables: 4x PauliZ + 4x PauliZ@PauliZ ring correlations -> linear readout",
        "circuitDepth": int(depth) if depth is not None else 24,
        "numGates": int(num_gates) if num_gates is not None else 48,
        "trainableQuantumParams": int(model.scale_w.numel() + model.rot_w.numel()),
        "trainableReadoutParams": int(sum(p.numel() for p in model.readout.parameters())),
    }


def benchmark_quantum_latency(model: EntangledDataReuploadingVQC, Z_test: np.ndarray, n_samples: int = 25) -> dict[str, float]:
    model.eval()
    latencies_ms: list[float] = []
    subset = Z_test[: min(n_samples, len(Z_test))]
    with torch.no_grad():
        for row in subset:
            t0 = time.perf_counter()
            logits = model(torch.tensor(row, dtype=torch.float32).unsqueeze(0))
            _ = torch.softmax(logits, dim=-1)
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
    arr = np.array(latencies_ms, dtype=np.float64)
    return {
        "meanMs": round(float(np.mean(arr)), 2),
        "p95Ms": round(float(np.percentile(arr, 95)), 2),
        "samplesTimed": len(latencies_ms),
        "note": "4-qubit Entangled Data-Reuploading circuit + 8-observable readout; full image adds ResNet18 extraction latency.",
    }


def write_model_card(
    classical_metrics: dict[str, Any],
    quantum_metrics: dict[str, Any],
    combined_out: Path,
    card_out: Path,
) -> None:
    q_sel = quantum_metrics["selectedModel"]
    c_full = classical_metrics["classicalFullCnn"]
    c_lr4 = classical_metrics["classicalPca4Logistic"]
    c_mlp4 = classical_metrics["classicalPca4Mlp"]
    specs = quantum_metrics["circuitSpecs"]
    ds = classical_metrics["dataset"]
    total_q_params = specs["trainableQuantumParams"] + specs["trainableReadoutParams"]

    combined = {
        "schemaVersion": "2.2",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "primaryInferenceModel": "quantumVqc4Qubit",
        "dataset": ds,
        "embeddingExtraction": classical_metrics["embeddingExtraction"],
        "models": {
            "quantumVqc4Qubit": q_sel,
            "classicalFullCnn": c_full,
            "classicalPca4Logistic": c_lr4,
            "classicalPca4Mlp": c_mlp4,
        },
        "quantumMultiSeedRuns": [
            {k: v for k, v in run.items() if k != "curves"}
            for run in quantum_metrics["seedRuns"]
        ],
        "quantumCircuitSpecs": specs,
        "honestConclusion": (
            f"Measured on untouched held-out real PlantVillage Tomato images (n={ds['totals']['test']}) "
            f"after 64-bit dHash near-duplicate removal before splitting. The primary 4-qubit PennyLane "
            f"Entangled Data-Re-Uploading VQC achieves {q_sel['test']['accuracy']*100:.2f}% test accuracy "
            f"({q_sel['test']['macroF1']:.4f} macro F1) using only {total_q_params} trainable parameters "
            f"(vs. 260 in PCA-4 MLP at {c_mlp4['test']['accuracy']*100:.2f}%, {c_lr4['test']['accuracy']*100:.2f}% in PCA-4 LR, "
            f"and 8.4M+ in Fine-Tuned ResNet18 layer4+fc at {c_full['test']['accuracy']*100:.2f}%). "
            "Because PennyLane executes on a classical statevector simulator (default.qubit), this demonstrates "
            "high parameter-efficient classification on compressed quantum encodings without claiming quantum hardware supremacy."
        ),
    }
    combined_out.write_text(json.dumps(combined, indent=2), encoding="utf-8")

    md = f"""# AgroSense AI — PlantVillage Tomato Model Card (v2.2 · Primary Quantum VQC)

Generated: {combined["generatedAtUtc"]}

## 1. Dataset & Leakage Controls
- **Dataset:** {ds["name"]}
- **Origin:** {ds["sourceRepository"]} (commit `{ds["commitSha"]}`)
- **License:** {ds["license"]}
- **Classes ({len(ds["classes"])}):** {", ".join(f"`{c}`" for c in ds["classes"])}
- **Deduplication:** 64-bit dHash (Hamming <= 4) + SHA-256 exact match performed *before* splitting ({ds["nearDuplicatesRemoved"]} near-duplicates removed).
- **Split totals:** Train = {ds["totals"]["train"]}, Validation = {ds["totals"]["val"]}, Held-out Test = {ds["totals"]["test"]}.
- **Leakage prevention:** ResNet18 `layer4` fine-tuning, augmentation, `StandardScaler`, `PCA(4)`, and `[0, pi]` angle scaling were fitted exclusively on `train`. Checkpoint & seed selection used `val` macro F1; `test` remained untouched until final evaluation.

## 2. Held-Out Test Comparison (Identical Splits, n = {ds["totals"]["test"]})

| Model | Features | Trainable Head Params | Test Accuracy | Macro F1 | Training Time (s) | Notes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| **Primary: Quantum 4-Qubit Entangled VQC** | 4-d PCA → 4x Re-Uploading | **{total_q_params}** | **{q_sel["test"]["accuracy"]:.4f}** | **{q_sel["test"]["macroF1"]:.4f}** | {q_sel["trainingSeconds"]:.2f} | Best val seed `{q_sel["seed"]}`; 8 Z / ZZ observables; QNode {q_sel["circuitLatency"]["meanMs"]} ms |
| **Classical Fine-Tuned CNN (`ResNet18 layer4+fc`)** | 512-d fine-tuned CNN | 8,395,780 | {c_full["test"]["accuracy"]:.4f} | {c_full["test"]["macroF1"]:.4f} | {c_full["trainingSeconds"]:.2f} | Reference classical CNN; E2E {c_full["inferenceLatency"]["meanMs"]} ms |
| **Classical PCA-4 Logistic Regression** | Same 4-d PCA | 20 | {c_lr4["test"]["accuracy"]:.4f} | {c_lr4["test"]["macroF1"]:.4f} | {c_lr4["trainingSeconds"]:.4f} | Same 4-d features & splits |
| **Classical PCA-4 MLP(16, 8)** | Same 4-d PCA | 260 | {c_mlp4["test"]["accuracy"]:.4f} | {c_mlp4["test"]["macroF1"]:.4f} | {c_mlp4["trainingSeconds"]:.4f} | Same 4-d features & splits |

## 3. Quantum Circuit Specification & Multi-Seed Runs
- **Simulator:** {specs["backend"]} (PennyLane `{specs["pennylaneVersion"]}`)
- **Qubits / Layers / Depth / Gates:** {specs["nQubits"]} qubits, {specs["nLayers"]} Entangled Data-Re-Uploading layers, depth {specs["circuitDepth"]}, {specs["numGates"]} gates ({specs["trainableQuantumParams"]} quantum + {specs["trainableReadoutParams"]} readout params)
- **Encoding:** {specs["encoding"]}
- **Ansatz:** {specs["ansatz"]}
- **Observables:** {specs["measurement"]}
- **Optimizer & Budget:** AdamW (`lr={quantum_metrics["trainingConfig"]["lr"]}`, `epochs={quantum_metrics["trainingConfig"]["epochs"]}`, `batch_size={quantum_metrics["trainingConfig"]["batchSize"]}`, label_smoothing=0.04)

| Seed | Val Macro F1 | Test Accuracy | Test Macro F1 | Wall-Clock (s) |
| ---: | ---: | ---: | ---: | ---: |
"""
    for run in quantum_metrics["seedRuns"]:
        md += f"| {run['seed']} | {run['validationMacroF1']:.4f} | {run['test']['accuracy']:.4f} | {run['test']['macroF1']:.4f} | {run['trainingSeconds']:.3f} |\n"

    md += """
## 4. Limitations & Honest Interpretation
- PlantVillage images are controlled single-leaf photographs; real field lighting, soil background, and unseen tomato diseases are out-of-distribution and require uncertainty review.
- Confidence scores are uncalibrated softmax probabilities, not calibrated biological certainty.
- The 4-qubit PennyLane circuit executes on a classical statevector simulator (`default.qubit`) over train-fitted PCA(4) features; this demonstrates high parameter-efficient performance in simulation without claiming quantum hardware advantage.
- Visual classification supports evidence-based inspection only and never prescribes real agricultural chemical dosages.
"""
    card_out.write_text(md, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Train 4-qubit PennyLane Entangled Data-Reuploading VQC on PCA(4).")
    parser.add_argument("--checkpoints-dir", type=Path, default=Path("checkpoints"))
    parser.add_argument("--classical-metrics", type=Path, default=Path("research/classical/classical_metrics.json"))
    parser.add_argument("--quantum-metrics-out", type=Path, default=Path("research/quantum/quantum_metrics.json"))
    parser.add_argument("--evaluation-out", type=Path, default=Path("research/evaluation_report.json"))
    parser.add_argument("--model-card-out", type=Path, default=Path("research/MODEL_CARD.md"))
    parser.add_argument("--epochs", type=int, default=35)
    parser.add_argument("--lr", type=float, default=0.035)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--seeds", type=int, nargs="+", default=[42, 101, 2026])
    args = parser.parse_args()

    emb_path = args.checkpoints_dir / "plantvillage_resnet18_embeddings.npz"
    bundle_path = args.checkpoints_dir / "classical_resnet18_head.joblib"
    if not emb_path.exists():
        raise FileNotFoundError(f"Missing {emb_path}. Run research/classical/train_classical.py first.")
    data = np.load(emb_path, allow_pickle=False)
    classes = [str(c) for c in data["classes"].tolist()]
    Z_train = data["Z_train_angles"]
    y_train = data["y_train"]
    Z_val = data["Z_val_angles"]
    y_val = data["y_val"]
    Z_test = data["Z_test_angles"]
    y_test = data["y_test"]

    # Include train-only augmented embeddings through the exact train-fitted PCA(4) + angle scaler.
    if "X_train_aug_s" in data.files and bundle_path.exists():
        bundle = joblib.load(bundle_path)
        Z_aug_raw = bundle["pca_4"].transform(data["X_train_aug_s"])
        Z_aug = np.clip(bundle["angle_scaler"].transform(Z_aug_raw), 0.0, float(np.pi)).astype(np.float32)
        Z_train_fit = np.vstack([Z_train, Z_aug])
        y_train_fit = np.concatenate([y_train, y_train])
    else:
        Z_train_fit = Z_train
        y_train_fit = y_train

    seed_runs: list[dict[str, Any]] = []
    best_model: EntangledDataReuploadingVQC | None = None
    best_run: dict[str, Any] | None = None

    for seed in args.seeds:
        print(
            f"Training 4-qubit Entangled Data-Reuploading VQC (seed={seed}, epochs={args.epochs}, n_train={len(Z_train_fit)})...",
            flush=True,
        )
        model, run_info = train_single_seed(
            seed=seed,
            Z_train=Z_train_fit,
            y_train=y_train_fit,
            Z_val=Z_val,
            y_val=y_val,
            Z_test=Z_test,
            y_test=y_test,
            classes=classes,
            epochs=args.epochs,
            lr=args.lr,
            batch_size=args.batch_size,
        )
        print(
            f"  seed={seed}: val_macro_f1={run_info['validationMacroF1']:.4f} "
            f"test_acc={run_info['test']['accuracy']:.4f} "
            f"test_macro_f1={run_info['test']['macroF1']:.4f} ({run_info['trainingSeconds']:.2f}s)",
            flush=True,
        )
        seed_runs.append(run_info)
        if best_run is None or run_info["validationMacroF1"] > best_run["validationMacroF1"]:
            best_run = run_info
            best_model = model

    assert best_model is not None and best_run is not None
    circuit_specs = inspect_circuit_specs(best_model)
    circuit_latency = benchmark_quantum_latency(best_model, Z_test)

    ckpt_payload = {
        "modelVersion": "quantum-vqc-4q-entangled-reuploading-v2.2",
        "architectureType": "entangled_reuploading_pca4",
        "nQubits": N_QUBITS,
        "nLayers": N_LAYERS,
        "classes": classes,
        "selectedSeed": best_run["seed"],
        "stateDict": best_model.state_dict(),
        "circuitSpecs": circuit_specs,
    }
    torch.save(ckpt_payload, args.checkpoints_dir / "quantum_vqc.pt")
    torch.save(ckpt_payload, args.checkpoints_dir / "quantum_qml_model.pth")

    quantum_metrics = {
        "schemaVersion": "2.2",
        "evaluatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "modelVersion": "quantum-vqc-4q-entangled-reuploading-v2.2",
        "trainingConfig": {
            "optimizer": "AdamW",
            "lr": args.lr,
            "weightDecay": 2e-3,
            "labelSmoothing": 0.04,
            "epochs": args.epochs,
            "batchSize": args.batch_size,
            "seeds": args.seeds,
            "selectionCriterion": "validation_macro_f1",
            "sampleBudget": int(len(Z_train_fit)),
        },
        "circuitSpecs": circuit_specs,
        "seedRuns": seed_runs,
        "selectedModel": {
            **best_run,
            "modelVersion": "quantum-vqc-4q-entangled-reuploading-v2.2",
            "circuitLatency": circuit_latency,
            "scoreCalibration": "uncalibrated_softmax_probabilities",
        },
    }

    args.quantum_metrics_out.parent.mkdir(parents=True, exist_ok=True)
    args.quantum_metrics_out.write_text(json.dumps(quantum_metrics, indent=2), encoding="utf-8")

    if args.classical_metrics.exists():
        classical_metrics = json.loads(args.classical_metrics.read_text(encoding="utf-8"))
        write_model_card(classical_metrics, quantum_metrics, args.evaluation_out, args.model_card_out)
        training_curves_out = args.evaluation_out.parent / "training_metrics.json"
        training_curves_out.write_text(
            json.dumps(
                {
                    "schemaVersion": "2.2",
                    "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
                    "primaryInferenceModel": "quantumVqc4Qubit",
                    "dataset": classical_metrics["dataset"],
                    "classical": {
                        "fullCnnLr": classical_metrics["classicalFullCnn"],
                        "pytorchTransferHead": classical_metrics.get("classicalPytorchTransferHead"),
                        "pca4Logistic": classical_metrics["classicalPca4Logistic"],
                        "pca4Mlp": classical_metrics["classicalPca4Mlp"],
                    },
                    "quantum": {
                        "selectedModel": quantum_metrics["selectedModel"],
                        "circuitSpecs": quantum_metrics["circuitSpecs"],
                        "seedRuns": [
                            {k: v for k, v in run.items() if k != "curves"}
                            for run in quantum_metrics["seedRuns"]
                        ],
                    },
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"Wrote {args.evaluation_out}, {training_curves_out}, and {args.model_card_out}", flush=True)


if __name__ == "__main__":
    main()
