# AgroSense AI — PlantVillage Tomato Model Card

Generated: 2026-12-03T13:18:50.231864+00:00

## 1. Dataset & Leakage Controls
- **Dataset:** PlantVillage Tomato (4-class color subset)
- **Origin:** https://github.com/spMohanty/PlantVillage-Dataset (commit `7f7ecc7e1eaca78107e3affe7cb5abd9427e139a`)
- **License:** CC0 / Public academic benchmark (Hughes & Salathe, 2015; spMohanty/PlantVillage-Dataset)
- **Classes (4):** `tomato_bacterial_spot`, `tomato_early_blight`, `tomato_healthy`, `tomato_late_blight`
- **Deduplication:** 64-bit dHash (Hamming <= 4) + SHA-256 exact match performed *before* splitting (1 near-duplicates removed).
- **Split totals:** Train = 391, Validation = 84, Held-out Test = 84.
- **Leakage prevention:** `StandardScaler`, `PCA(4)`, and angle scaling (`[0, pi]`) were fitted exclusively on the training split. Model selection used the validation split; the held-out test set was untouched until final evaluation.

## 2. Held-Out Test Comparison (Identical Splits)

| Model | Features | Test Accuracy | Macro F1 | Training Time (s) | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| **Classical CNN (`ResNet18 + LR`)** | 512-d frozen ResNet18 | 0.8690 | 0.8680 | 0.089 | Full CNN embeddings; e2e mean latency 27.64 ms |
| **Classical PCA-4 LR** | 4-d PCA (same as QML) | 0.6905 | 0.6897 | 0.1099 | Same 4-d compressed input as VQC |
| **Classical PCA-4 MLP** | 4-d PCA (same as QML) | 0.6786 | 0.6769 | 0.3204 | MLP(16, 8) on same 4-d input |
| **Quantum 4-Qubit VQC (PennyLane)** | 4-d PCA -> RY angles | 0.7024 | 0.7060 | 11.018 | Best val seed `42`; QNode mean latency 10.41 ms |

## 3. Quantum Circuit Specification & Multi-Seed Runs
- **Simulator:** pennylane.default.qubit (classical statevector simulator) (PennyLane `0.42.3`)
- **Qubits / Layers / Depth / Gates:** 4 qubits, 3 layers, depth 19, 37 gates
- **Encoding:** AngleEmbedding(rotation=Y) on train-fitted PCA(4) scaled to [0, pi]
- **Ansatz:** Per-layer RY + RZ on each qubit followed by cyclic CNOT ring
- **Optimizer & Budget:** Adam (`lr=0.05`, `epochs=40`, `batch_size=32`, train samples = 391)

| Seed | Val Macro F1 | Test Accuracy | Test Macro F1 | Wall-Clock (s) |
| ---: | ---: | ---: | ---: | ---: |
| 42 | 0.8085 | 0.7024 | 0.7060 | 11.018 |
| 101 | 0.7964 | 0.7024 | 0.6959 | 11.272 |
| 2026 | 0.8045 | 0.7024 | 0.7038 | 11.158 |

## 4. Limitations & Honest Interpretation
- PlantVillage images are studio/controlled single-leaf photos on uniform backgrounds; field lighting, occlusion, and unseen tomato cultivars/diseases are out-of-distribution and should be flagged as uncertain.
- Confidence scores are uncalibrated softmax probabilities, not calibrated clinical/agronomic certainty.
- The 4-qubit PennyLane variational circuit runs on a classical statevector simulator over 4-d PCA features; this is an educational/research comparison and does **not** establish quantum advantage.
- Visual classification supports evidence-based hypotheses only; it does not prove biological causation or prescribe real agricultural chemical dosages.
