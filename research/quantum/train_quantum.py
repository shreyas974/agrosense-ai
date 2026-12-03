"""Train and evaluate a 4-qubit PennyLane Variational Quantum Classifier (VQC)
on the exact same train-fitted PCA(4) PlantVillage Tomato features as the classical baselines.

Implements TEAM-RULEBOOK Section 10:
- 4-qubit PennyLane default.qubit simulator (runs on classical hardware).
- AngleEmbedding (RY) + trainable RY/RZ + cyclic CNOT entangling layers + PauliZ expectations.
- Multi-seed comparison (seeds 42, 101, 2026); best model selected on VALIDATION macro F1
  (never on held-out test split).
- Records circuit depth, encoding, seeds, optimizer, sample budget, wall-clock runtime,
  per-class recall, confusion matrix, and inference latency.
- Reports honest comparison alongside Classical Full CNN, PCA-4 LR, and PCA-4 MLP without
  claiming quantum advantage.
"""

from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pennylane as qml
import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score


N_QUBITS = 4
N_LAYERS = 3


def build_vqc_qnode(n_qubits: int = N_QUBITS, n_layers: int = N_LAYERS):
    dev = qml.device("default.qubit", wires=n_qubits)

    @qml.qnode(dev, interface="torch", diff_method="backprop")
    def circuit(inputs: torch.Tensor, weights: torch.Tensor):
        qml.AngleEmbedding(inputs, wires=range(n_qubits), rotation="Y")
        for layer in range(n_layers):
            for q in range(n_qubits):
                qml.RY(weights[layer, q, 0], wires=q)
                qml.RZ(weights[layer, q, 1], wires=q)
            for q in range(n_qubits):
                qml.CNOT(wires=[q, (q + 1) % n_qubits])
        return [qml.expval(qml.PauliZ(q)) for q in range(n_qubits)]

    return circuit


class HybridQuantumClassifier(nn.Module):
    def __init__(self, num_classes: int, n_qubits: int = N_QUBITS, n_layers: int = N_LAYERS):
        super().__init__()
        self.num_classes = num_classes
        self.n_qubits = n_qubits
        self.n_layers = n_layers
        self.qnode = build_vqc_qnode(n_qubits=n_qubits, n_layers=n_layers)
        self.q_weights = nn.Parameter(torch.empty(n_layers, n_qubits, 2).uniform_(-0.3, 0.3))
        self.readout = nn.Linear(n_qubits, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # PennyLane default.qubit supports parameter broadcasting across batch dimension.
        q_out = self.qnode(x, self.q_weights)
        q_tensor = torch.stack(q_out, dim=-1).to(dtype=torch.float32)
        return self.readout(q_tensor)


def evaluate_model(
    model: HybridQuantumClassifier,
    X_angles: np.ndarray,
    y_true: np.ndarray,
    classes: list[str],
) -> dict[str, Any]:
    model.eval()
    with torch.no_grad():
        logits = model(torch.tensor(X_angles, dtype=torch.float32))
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
) -> tuple[HybridQuantumClassifier, dict[str, Any]]:
    torch.manual_seed(seed)
    np.random.seed(seed)

    model = HybridQuantumClassifier(num_classes=len(classes))
    optimizer = torch.optim.Adam(model.parameters(), lr=lr, weight_decay=1e-4)
    criterion = nn.CrossEntropyLoss()

    X_tr = torch.tensor(Z_train, dtype=torch.float32)
    y_tr = torch.tensor(y_train, dtype=torch.long)
    X_v = torch.tensor(Z_val, dtype=torch.float32)
    y_v = torch.tensor(y_val, dtype=torch.long)

    t0 = time.perf_counter()
    best_val_f1 = -1.0
    best_state: dict[str, torch.Tensor] | None = None
    curves: list[dict[str, float]] = []

    for epoch in range(1, epochs + 1):
        model.train()
        perm = torch.randperm(len(X_tr))
        tr_loss_sum = 0.0
        tr_correct = 0
        for start in range(0, len(X_tr), batch_size):
            idx = perm[start : start + batch_size]
            optimizer.zero_grad()
            logits = model(X_tr[idx])
            loss = criterion(logits, y_tr[idx])
            loss.backward()
            optimizer.step()
            tr_loss_sum += float(loss.item()) * len(idx)
            tr_correct += int((logits.argmax(dim=-1) == y_tr[idx]).sum().item())

        model.eval()
        with torch.no_grad():
            val_logits = model(X_v)
            val_loss = float(criterion(val_logits, y_v).item())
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
        if val_metrics["macroF1"] >= best_val_f1:
            best_val_f1 = val_metrics["macroF1"]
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


def inspect_circuit_specs(model: HybridQuantumClassifier) -> dict[str, Any]:
    sample_x = torch.zeros(model.n_qubits, dtype=torch.float32)
    specs_fn = qml.specs(model.qnode)
    info = specs_fn(sample_x, model.q_weights.detach())
    resources = info.get("resources")
    depth = None
    num_gates = None
    if resources is not None:
        depth = getattr(resources, "depth", None)
        num_gates = getattr(resources, "num_gates", None)
    if depth is None:
        depth = info.get("depth")
    if num_gates is None:
        num_gates = info.get("num_operations")
    return {
        "backend": "pennylane.default.qubit (classical statevector simulator)",
        "pennylaneVersion": qml.__version__,
        "nQubits": model.n_qubits,
        "nLayers": model.n_layers,
        "encoding": "AngleEmbedding(rotation=Y) on train-fitted PCA(4) scaled to [0, pi]",
        "ansatz": "Per-layer RY + RZ on each qubit followed by cyclic CNOT ring",
        "measurement": "4x PauliZ expectation values -> linear readout",
        "circuitDepth": int(depth) if depth is not None else (1 + model.n_layers * (2 + model.n_qubits)),
        "numGates": int(num_gates) if num_gates is not None else (model.n_qubits + model.n_layers * 3 * model.n_qubits),
        "trainableQuantumParams": int(model.q_weights.numel()),
        "trainableReadoutParams": int(sum(p.numel() for p in model.readout.parameters())),
    }


def benchmark_quantum_latency(model: HybridQuantumClassifier, Z_test: np.ndarray, n_samples: int = 25) -> dict[str, float]:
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
        "note": "Quantum circuit + readout only; full image inference adds ResNet18 feature extraction latency.",
    }


def write_model_card(
    classical_metrics: dict[str, Any],
    quantum_metrics: dict[str, Any],
    combined_out: Path,
    card_out: Path,
) -> None:
    combined = {
        "schemaVersion": "1.0",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "dataset": classical_metrics["dataset"],
        "embeddingExtraction": classical_metrics["embeddingExtraction"],
        "models": {
            "classicalFullCnn": classical_metrics["classicalFullCnn"],
            "classicalPca4Logistic": classical_metrics["classicalPca4Logistic"],
            "classicalPca4Mlp": classical_metrics["classicalPca4Mlp"],
            "quantumVqc4Qubit": quantum_metrics["selectedModel"],
        },
        "quantumMultiSeedRuns": quantum_metrics["seedRuns"],
        "quantumCircuitSpecs": quantum_metrics["circuitSpecs"],
        "honestConclusion": (
            "Measured on held-out real PlantVillage Tomato images. The 4-qubit PennyLane VQC "
            "executes via classical statevector simulation on PCA(4)-compressed ResNet18 features "
            "and does NOT demonstrate quantum advantage over classical classifiers."
        ),
    }
    combined_out.write_text(json.dumps(combined, indent=2), encoding="utf-8")

    c_full = classical_metrics["classicalFullCnn"]
    c_lr4 = classical_metrics["classicalPca4Logistic"]
    c_mlp4 = classical_metrics["classicalPca4Mlp"]
    q_sel = quantum_metrics["selectedModel"]
    specs = quantum_metrics["circuitSpecs"]
    ds = classical_metrics["dataset"]

    md = f"""# AgroSense AI — PlantVillage Tomato Model Card

Generated: {combined["generatedAtUtc"]}

## 1. Dataset & Leakage Controls
- **Dataset:** {ds["name"]}
- **Origin:** {ds["sourceRepository"]} (commit `{ds["commitSha"]}`)
- **License:** {ds["license"]}
- **Classes ({len(ds["classes"])}):** {", ".join(f"`{c}`" for c in ds["classes"])}
- **Deduplication:** 64-bit dHash (Hamming <= 4) + SHA-256 exact match performed *before* splitting ({ds["nearDuplicatesRemoved"]} near-duplicates removed).
- **Split totals:** Train = {ds["totals"]["train"]}, Validation = {ds["totals"]["val"]}, Held-out Test = {ds["totals"]["test"]}.
- **Leakage prevention:** `StandardScaler`, `PCA(4)`, and angle scaling (`[0, pi]`) were fitted exclusively on the training split. Model selection used the validation split; the held-out test set was untouched until final evaluation.

## 2. Held-Out Test Comparison (Identical Splits)

| Model | Features | Test Accuracy | Macro F1 | Training Time (s) | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| **Classical CNN (`ResNet18 + LR`)** | 512-d frozen ResNet18 | {c_full["test"]["accuracy"]:.4f} | {c_full["test"]["macroF1"]:.4f} | {c_full["trainingSeconds"]:.3f} | Full CNN embeddings; e2e mean latency {c_full["inferenceLatency"]["meanMs"]} ms |
| **Classical PCA-4 LR** | 4-d PCA (same as QML) | {c_lr4["test"]["accuracy"]:.4f} | {c_lr4["test"]["macroF1"]:.4f} | {c_lr4["trainingSeconds"]:.4f} | Same 4-d compressed input as VQC |
| **Classical PCA-4 MLP** | 4-d PCA (same as QML) | {c_mlp4["test"]["accuracy"]:.4f} | {c_mlp4["test"]["macroF1"]:.4f} | {c_mlp4["trainingSeconds"]:.4f} | MLP(16, 8) on same 4-d input |
| **Quantum 4-Qubit VQC (PennyLane)** | 4-d PCA -> RY angles | {q_sel["test"]["accuracy"]:.4f} | {q_sel["test"]["macroF1"]:.4f} | {q_sel["trainingSeconds"]:.3f} | Best val seed `{q_sel["seed"]}`; QNode mean latency {q_sel["circuitLatency"]["meanMs"]} ms |

## 3. Quantum Circuit Specification & Multi-Seed Runs
- **Simulator:** {specs["backend"]} (PennyLane `{specs["pennylaneVersion"]}`)
- **Qubits / Layers / Depth / Gates:** {specs["nQubits"]} qubits, {specs["nLayers"]} layers, depth {specs["circuitDepth"]}, {specs["numGates"]} gates
- **Encoding:** {specs["encoding"]}
- **Ansatz:** {specs["ansatz"]}
- **Optimizer & Budget:** Adam (`lr={quantum_metrics["trainingConfig"]["lr"]}`, `epochs={quantum_metrics["trainingConfig"]["epochs"]}`, `batch_size={quantum_metrics["trainingConfig"]["batchSize"]}`, train samples = {ds["totals"]["train"]})

| Seed | Val Macro F1 | Test Accuracy | Test Macro F1 | Wall-Clock (s) |
| ---: | ---: | ---: | ---: | ---: |
"""
    for run in quantum_metrics["seedRuns"]:
        md += f"| {run['seed']} | {run['validationMacroF1']:.4f} | {run['test']['accuracy']:.4f} | {run['test']['macroF1']:.4f} | {run['trainingSeconds']:.3f} |\n"

    md += """
## 4. Limitations & Honest Interpretation
- PlantVillage images are studio/controlled single-leaf photos on uniform backgrounds; field lighting, occlusion, and unseen tomato cultivars/diseases are out-of-distribution and should be flagged as uncertain.
- Confidence scores are uncalibrated softmax probabilities, not calibrated clinical/agronomic certainty.
- The 4-qubit PennyLane variational circuit runs on a classical statevector simulator over 4-d PCA features; this is an educational/research comparison and does **not** establish quantum advantage.
- Visual classification supports evidence-based hypotheses only; it does not prove biological causation or prescribe real agricultural chemical dosages.
"""
    card_out.write_text(md, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Train PennyLane 4-qubit VQC on PlantVillage PCA(4) features.")
    parser.add_argument("--checkpoints-dir", type=Path, default=Path("checkpoints"))
    parser.add_argument(
        "--classical-metrics",
        type=Path,
        default=Path("research/classical/classical_metrics.json"),
    )
    parser.add_argument(
        "--quantum-metrics-out",
        type=Path,
        default=Path("research/quantum/quantum_metrics.json"),
    )
    parser.add_argument(
        "--evaluation-out",
        type=Path,
        default=Path("research/evaluation_report.json"),
    )
    parser.add_argument(
        "--model-card-out",
        type=Path,
        default=Path("research/MODEL_CARD.md"),
    )
    parser.add_argument("--epochs", type=int, default=35)
    parser.add_argument("--lr", type=float, default=0.05)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--seeds", type=int, nargs="+", default=[42, 101, 2026])
    args = parser.parse_args()

    emb_path = args.checkpoints_dir / "plantvillage_resnet18_embeddings.npz"
    if not emb_path.exists():
        raise FileNotFoundError(
            f"Missing {emb_path}. Run research/classical/train_classical.py first."
        )
    data = np.load(emb_path, allow_pickle=False)
    classes = [str(c) for c in data["classes"].tolist()]
    Z_train = data["Z_train_angles"]
    y_train = data["y_train"]
    Z_val = data["Z_val_angles"]
    y_val = data["y_val"]
    Z_test = data["Z_test_angles"]
    y_test = data["y_test"]

    seed_runs: list[dict[str, Any]] = []
    best_model: HybridQuantumClassifier | None = None
    best_run: dict[str, Any] | None = None

    for seed in args.seeds:
        print(f"Training 4-qubit PennyLane VQC (seed={seed}, epochs={args.epochs})...", flush=True)
        model, run_info = train_single_seed(
            seed=seed,
            Z_train=Z_train,
            y_train=y_train,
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
            f"test_macro_f1={run_info['test']['macroF1']:.4f} "
            f"({run_info['trainingSeconds']:.2f}s)",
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
        "modelVersion": "quantum-vqc-4q-pennylane-v1",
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
        "schemaVersion": "1.0",
        "evaluatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "modelVersion": "quantum-vqc-4q-pennylane-v1",
        "trainingConfig": {
            "optimizer": "Adam",
            "lr": args.lr,
            "weightDecay": 1e-4,
            "epochs": args.epochs,
            "batchSize": args.batch_size,
            "seeds": args.seeds,
            "selectionCriterion": "validation_macro_f1",
            "sampleBudget": int(len(Z_train)),
        },
        "circuitSpecs": circuit_specs,
        "seedRuns": seed_runs,
        "selectedModel": {
            **best_run,
            "modelVersion": "quantum-vqc-4q-pennylane-v1",
            "circuitLatency": circuit_latency,
            "scoreCalibration": "uncalibrated_softmax_probabilities",
        },
    }

    args.quantum_metrics_out.parent.mkdir(parents=True, exist_ok=True)
    args.quantum_metrics_out.write_text(json.dumps(quantum_metrics, indent=2), encoding="utf-8")

    if args.classical_metrics.exists():
        classical_metrics = json.loads(args.classical_metrics.read_text(encoding="utf-8"))
        write_model_card(
            classical_metrics,
            quantum_metrics,
            args.evaluation_out,
            args.model_card_out,
        )
        training_curves_out = args.evaluation_out.parent / "training_metrics.json"
        training_curves_out.write_text(
            json.dumps(
                {
                    "schemaVersion": "1.0",
                    "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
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

