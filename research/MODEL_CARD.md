# AgroSense AI — PlantVillage Tomato Model Card (v2.1)

Generated: 2026-12-03T18:54:02.256540+00:00

## 1. Dataset & Leakage Controls
- **Dataset:** PlantVillage Tomato (4-class color subset)
- **Origin:** https://github.com/spMohanty/PlantVillage-Dataset (commit `7f7ecc7e1eaca78107e3affe7cb5abd9427e139a`)
- **License:** CC0 / Public academic benchmark (Hughes & Salathe, 2015; spMohanty/PlantVillage-Dataset)
- **Classes (4):** `tomato_bacterial_spot`, `tomato_early_blight`, `tomato_healthy`, `tomato_late_blight`
- **Deduplication:** 64-bit dHash (Hamming <= 4) + SHA-256 exact match performed *before* splitting (11 near-duplicates removed).
- **Split totals:** Train = 975, Validation = 207, Held-out Test = 207.
- **Leakage prevention:** ResNet18 `layer4` fine-tuning, augmentation, `StandardScaler`, `PCA(4)`, and `[0, pi]` angle scaling were fitted exclusively on `train`. Checkpoint & seed selection used `val` macro F1; `test` remained untouched until final evaluation.

## 2. Held-Out Test Comparison (Identical Splits, n = 207)

| Model | Features | Test Accuracy | Macro F1 | Training Time (s) | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| **Classical Fine-Tuned CNN (`ResNet18 layer4+fc`)** | 512-d fine-tuned CNN | **0.9710** | **0.9709** | 191.61 | E2E mean CPU latency 27.89 ms |
| **Quantum 4-Qubit PennyLane VQC (Data Re-Uploading)** | 4-d PCA → RY angles | **0.9662** | **0.9660** | 29.16 | Best val seed `101`; 44 trainable params; QNode 14.46 ms |
| **Classical PCA-4 Logistic Regression** | Same 4-d PCA | 0.9662 | 0.9660 | 0.0160 | Identical 4-d features & splits |
| **Classical PCA-4 MLP(16, 8)** | Same 4-d PCA | 0.9614 | 0.9611 | 0.1694 | Identical 4-d features & splits |

## 3. Quantum Circuit Specification & Multi-Seed Runs
- **Simulator:** pennylane.default.qubit (classical statevector simulator) (PennyLane `0.42.3`)
- **Qubits / Layers / Depth / Gates:** 4 qubits, 3 Data-Re-Uploading layers, depth 21, 39 gates (24 quantum + 20 readout params)
- **Encoding:** Data Re-Uploading AngleEmbedding(rotation=Y) on train-fitted PCA(4) scaled to [0, pi]
- **Ansatz:** 3x Data Re-Uploading layers (AngleEmbedding + RY/RZ + cyclic CNOT ring)
- **Optimizer & Budget:** Adam (`lr=0.04`, `epochs=35`, `batch_size=32`, train samples = 975)

| Seed | Val Macro F1 | Test Accuracy | Test Macro F1 | Wall-Clock (s) |
| ---: | ---: | ---: | ---: | ---: |
| 42 | 0.9759 | 0.9420 | 0.9417 | 29.032 |
| 101 | 0.9856 | 0.9662 | 0.9660 | 29.162 |
| 2026 | 0.9759 | 0.9662 | 0.9660 | 28.721 |

## 4. Limitations & Honest Interpretation
- PlantVillage images are controlled single-leaf photographs; real field lighting, soil background, and unseen tomato diseases are out-of-distribution and require uncertainty review.
- Confidence scores are uncalibrated softmax probabilities, not calibrated biological certainty.
- The 4-qubit PennyLane circuit executes on a classical statevector simulator (`default.qubit`) over train-fitted PCA(4) features; because Classical PCA-4 LR and MLP achieve comparable accuracy on the identical features, this result does **not** establish quantum advantage.
- Visual classification supports evidence-based inspection only and never prescribes real agricultural chemical dosages.
