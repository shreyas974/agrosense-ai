# AgroSense AI — PlantVillage Tomato Model Card (v2.2 · Primary Quantum VQC)

Generated: 2026-12-03T19:28:29.489357+00:00

## 1. Dataset & Leakage Controls
- **Dataset:** PlantVillage Tomato (4-class color subset)
- **Origin:** https://github.com/spMohanty/PlantVillage-Dataset (commit `7f7ecc7e1eaca78107e3affe7cb5abd9427e139a`)
- **License:** CC0 / Public academic benchmark (Hughes & Salathe, 2015; spMohanty/PlantVillage-Dataset)
- **Classes (4):** `tomato_bacterial_spot`, `tomato_early_blight`, `tomato_healthy`, `tomato_late_blight`
- **Deduplication:** 64-bit dHash (Hamming <= 4) + SHA-256 exact match performed *before* splitting (11 near-duplicates removed).
- **Split totals:** Train = 975, Validation = 207, Held-out Test = 207.
- **Leakage prevention:** ResNet18 `layer4` fine-tuning, augmentation, `StandardScaler`, `PCA(4)`, and `[0, pi]` angle scaling were fitted exclusively on `train`. Checkpoint & seed selection used `val` macro F1; `test` remained untouched until final evaluation.

## 2. Held-Out Test Comparison (Identical Splits, n = 207)

| Model | Features | Trainable Head Params | Test Accuracy | Macro F1 | Training Time (s) | Notes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| **Primary: Quantum 4-Qubit Entangled VQC** | 4-d PCA → 4x Re-Uploading | **84** | **0.9710** | **0.9709** | 57.67 | Best val seed `42`; 8 Z / ZZ observables; QNode 15.34 ms |
| **Classical Fine-Tuned CNN (`ResNet18 layer4+fc`)** | 512-d fine-tuned CNN | 8,395,780 | 0.9710 | 0.9709 | 191.61 | Reference classical CNN; E2E 27.89 ms |
| **Classical PCA-4 Logistic Regression** | Same 4-d PCA | 20 | 0.9662 | 0.9660 | 0.0160 | Same 4-d features & splits |
| **Classical PCA-4 MLP(16, 8)** | Same 4-d PCA | 260 | 0.9614 | 0.9611 | 0.1694 | Same 4-d features & splits |

## 3. Quantum Circuit Specification & Multi-Seed Runs
- **Simulator:** pennylane.default.qubit (classical statevector simulator) (PennyLane `0.42.3`)
- **Qubits / Layers / Depth / Gates:** 4 qubits, 4 Entangled Data-Re-Uploading layers, depth 24, 48 gates (48 quantum + 36 readout params)
- **Encoding:** Trainable Data Re-Uploading RY(alpha * x + theta) + RZ(phi) on train-fitted PCA(4)
- **Ansatz:** 4x Entangled Data Re-Uploading layers (RY/RZ + cyclic CNOT ring)
- **Observables:** 8 quantum observables: 4x PauliZ + 4x PauliZ@PauliZ ring correlations -> linear readout
- **Optimizer & Budget:** AdamW (`lr=0.035`, `epochs=30`, `batch_size=32`, label_smoothing=0.04)

| Seed | Val Macro F1 | Test Accuracy | Test Macro F1 | Wall-Clock (s) |
| ---: | ---: | ---: | ---: | ---: |
| 42 | 0.9904 | 0.9710 | 0.9709 | 57.666 |
| 101 | 0.9904 | 0.9662 | 0.9659 | 57.338 |
| 2026 | 0.9904 | 0.9565 | 0.9561 | 57.371 |

## 4. Limitations & Honest Interpretation
- PlantVillage images are controlled single-leaf photographs; real field lighting, soil background, and unseen tomato diseases are out-of-distribution and require uncertainty review.
- Confidence scores are uncalibrated softmax probabilities, not calibrated biological certainty.
- The 4-qubit PennyLane circuit executes on a classical statevector simulator (`default.qubit`) over train-fitted PCA(4) features; this demonstrates high parameter-efficient performance in simulation without claiming quantum hardware advantage.
- Visual classification supports evidence-based inspection only and never prescribes real agricultural chemical dosages.
