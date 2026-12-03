# AgroSense AI · Kanmani (ಕಣ್ಮಣಿ) — Progress Log

Active Branch: `shreyas/ai-qml-simulation`  
Last Updated: `2026-12-03T22:43:00+05:30`

---

## Completed Modules

### 1. Real PlantVillage Tomato Dataset & Dual ML/QML Pipeline (`research/`)
- `research/prepare_plantvillage.py`: Fetches 4 Tomato classes from `spMohanty/PlantVillage-Dataset@7f7ecc7e1e`, removes exact + 64-bit dHash near-duplicates before splitting, outputs stratified splits (`391 train / 84 val / 84 held-out test`) into gitignored `datasets/plantvillage_tomato/`, and publishes an unlabeled `test_catalog_public.json` (84 `PV-TOM-*` sample IDs, zero ground-truth label leakage).
- `research/classical/train_classical.py`: Frozen ImageNet ResNet18 (`512-d`) + train-only `StandardScaler` + LogisticRegression (**86.90% test accuracy**, **0.8680 macro F1**, **27.64 ms** mean e2e CPU latency), plus train-only `PCA(4)` compressed LogisticRegression (**69.05%**) and MLP (**67.86%**) baselines.
- `research/quantum/train_quantum.py`: 4-qubit, 3-layer PennyLane `default.qubit` VQC (`AngleEmbedding(RY)` + `RY/RZ` + cyclic `CNOT` ring, depth 19, 37 gates) evaluated across seeds `42`, `101`, `2026` (**70.24% test accuracy**, **0.7060 macro F1** for best validation seed `42`, **10.41 ms** QNode latency). No quantum advantage claimed.
- Published `research/MODEL_CARD.md` and `research/evaluation_report.json`.

### 2. Unified FastAPI Inference, WebSocket Bridge & Bilingual TTS (`services/inference/`)
- REST endpoints: `GET /health`, `GET /v1/metrics`, `GET /v1/samples`, `GET /v1/samples/{id}/image`, `POST /v1/predict` (multipart & JSON, 5 MB limit, Pillow + blur/blank quality gate, Classical vs. Quantum agreement/discrepancy check), `POST /v1/kanmani/report`, `POST /v1/kanmani/audio` / `POST /api/speak`, `GET /v1/gazebo/camera.jpg`, `POST /api/mission/start`, `POST /api/mission/stop`, `POST /api/voice/config`.
- WebSocket stream: `WS /ws/kanmani` (and `WS /ws/telemetry` alias) uniting 5-stage mission state (`FIELD_SCAN`, `DISEASE_DETECTION`, `RETURN_TO_CAMP`, `MEDICINE_PREP`, `DEPLOY_TREATMENT`), live Gazebo telemetry polling (`127.0.0.1:8765`), browser rover telemetry sync, real PlantVillage predictions, and Kanmani structured JSON action output.
- Bilingual Neural TTS (`services/inference/app/tts.py`): `edge-tts` Indian English (`en-IN-NeerjaNeural` Female, `en-IN-PrabhatNeural` Male) & Kannada (`kn-IN-SapnaNeural` Female, `kn-IN-GaganNeural` Male) with clean HTTP 503 offline fallback to browser Web Speech API.

### 3. Upgraded Kanmani Command Center WebApp & Gazebo Physics (`simulation-lab/`)
- Unified Next.js 16 + React 19 + Three.js/R3F Command Center (`simulation-lab/src/simulation/Lab.tsx`, `Scene.tsx`, `wsClient.ts`, `kanmani.ts`, `engine.ts`):
  - Top control bar with `English` / `ಕನ್ನಡ` / `EN + KN` language toggle, `Female · Kanmani` / `Male · Operator` voice switch, and live WS / Gazebo / PlantVillage status chips.
  - Multi-mode viewport: 3D Rover Field (automatically mirrors live Gazebo physical rover pose & A* path when connected), 2D LiDAR & Route Map, and split Gazebo RGB Camera + unlabeled PlantVillage sample preview.
  - Full-width 5-stage autonomous mission stepper with explicit Stage 3/4 operator confirmation gate before `SIMULATED` inert mixing.
  - Side-by-side Classical CNN vs. 4-qubit Quantum VQC comparison cards with real latency, consensus/discrepancy alerts, and held-out benchmark metrics.
  - Bilingual Kanmani Audio Player (`<audio>` MP3 + Web Speech fallback) with live transcript and JSON action output.
- Gazebo Harmonic 8.15 world (`simulation-lab/gazebo/`): portable relative asset URIs (`assets/soil.png`, `assets/leaf.obj`, `assets/leaf.mtl`), 360° LiDAR, A* obstacle replanning (`navigation.py`), 640×480 RGB camera (`/kanmani/camera`), dual 4-DOF arms, and 3-plant camera + PlantVillage inspection (`POST /inspect`).

---

## Verified Checks (Latest Run)
- `PYTHONPATH=services/inference .venv/bin/pytest -v services/inference/tests/ simulation-lab/tests/test_navigation.py` → **14/14 passed**
- `cd simulation-lab && npm run typecheck && npm test && npm run build` → `tsc` 0 errors, **10/10 tests passed**, `next build` succeeded (3/3 routes)
- `gz sdf -k simulation-lab/gazebo/farmland.sdf` → `Valid.`

---

## Known Environment Notes & Next Steps
- **ROS 2:** `/opt/ros` is not installed on this Ubuntu host; live physics uses native **Gazebo Harmonic 8.15** (`gz sim` + `gz.transport13` + `gz.msgs10`) bridged directly into FastAPI `/ws/kanmani`.
- **Teammate integration (Gates 1 & 3):** Coordinate with Jeeva (`jeeva/backend`) and Laxmi (`laxmi/frontend`) once root Next.js app and Firebase Auth/Firestore routes are scaffolded on `main`.
- **Auto-checkpoint helper:** Run `./auto_commit.sh` (or schedule every 30 minutes) on `shreyas/ai-qml-simulation` to commit incremental work safely.

---

## Phase 1–5 Update (2026-12-03 23:40 +05:30)
- **Merged `origin/laxmi/frontend` (`6304ae7`)**: All 37 files under `frontend/` cleanly integrated with zero conflicts (LandingPage, DashboardPage, OperationsPage, PredictPage, QuantumDefensePage, PredictionDrawer, PredictionSuite, FarmerAvatar).
- **Upgraded Classical & Quantum Training (`research/training_metrics.json`)**:
  - PyTorch augmented ResNet18 transfer head (`checkpoints/classical_crop_model.pth`): **88.10%** held-out PlantVillage test accuracy (21 epochs, early stopping).
  - Classical ResNet18-LR (`checkpoints/classical_resnet18_head.joblib`): **86.90%** held-out test accuracy.
  - 4-qubit PennyLane VQC (`checkpoints/quantum_qml_model.pth`, `checkpoints/quantum_vqc.pt`): **70.24%** test accuracy (0.7060 macro F1 across 40 epochs, seeds 42/101/2026; no quantum advantage claimed).
- **Auth, Kanmani QML Advisor & Frontend Command Center**:
  - Added JWT + PBKDF2-SHA256 SQLite auth (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`, demo account `farmer@kanmani.ag` / `kanmani2026`).
  - Added locked single-language (`en` / `kn`) Kanmani Farming & QML Knowledge Brain (`/api/kanmani/chat`, `/api/assistant/query`) + real PlantVillage `/api/predict/disease`.
  - Upgraded `frontend/` with Plus Jakarta Sans + JetBrains Mono + Noto Sans Kannada typography, atmospheric Framer Motion `LoginPage`, protected routes, `KanmaniRoverPage` (live Gazebo radar/LiDAR map, live RGB camera + PlantVillage sample, 4-qubit PennyLane circuit diagram, Recharts training curves), and two-way `KanmaniVoiceAssistant` with mic STT, waveform visualizer, and neural TTS.
- **Verified**: `pytest` **16/16 passed**, `simulation-lab` **10/10 tests passed**, `frontend` `tsc -b && vite build` clean, live E2E checks across `:5173`, `:3000`, `:8000`, and Gazebo `:8765` passed.

---

## v2.1 Accuracy Upgrade (>95% Zero-Leakage Held-Out PlantVillage Test, 2026-12-04 00:25 +05:30)
- **Expanded Deduplicated PlantVillage Tomato Dataset (`research/prepare_plantvillage.py --per-class 350`)**:
  - Downloaded 1,400 real PlantVillage Tomato images (`spMohanty/PlantVillage-Dataset@7f7ecc7e1e`), removed 11 near-duplicates via 64-bit dHash (Hamming <= 4) + SHA-256 *before* splitting, producing stratified **975 train / 207 val / 207 untouched held-out test** splits (`51/52/52/52`) and 207 unlabeled `PV-TOM-*` entries in `test_catalog_public.json`.
- **Classical Fine-Tuned ResNet18 (`research/classical/train_classical.py`, `classical-resnet18-finetuned-v2`)**:
  - Unfroze and fine-tuned `ResNet18 layer4 + Dropout(0.30) + Linear(512 -> 4)` with train-only augmentation, label smoothing (`0.05`), `AdamW`, `CosineAnnealingLR`, and val-F1 early stopping (12 epochs, val macro F1 `0.9856`).
  - **Held-out test (`n = 207`)**: **97.10% accuracy**, **0.9709 macro F1**, **27.89 ms** mean CPU latency.
  - Same-feature `PCA(4)` baselines: **96.62%** (`PCA-4 LogisticRegression`, `0.9660` macro F1) and **96.14%** (`PCA-4 MLP(16, 8)`, `0.9611` macro F1).
- **Pure 4-Qubit PennyLane Data-Re-Uploading VQC (`research/quantum/train_quantum.py`, `quantum-vqc-4q-reuploading-pca4-v2`)**:
  - 4-qubit, 3-layer Data-Re-Uploading circuit (`AngleEmbedding(RY)` + `RY/RZ` + cyclic `CNOT` ring, depth 21, 39 gates, 44 total trainable params = 24 quantum + 20 readout) trained on train-fitted `PCA(4)` angles across seeds `42`, `101`, `2026` (35 epochs).
  - **Best validation seed (`101`, val macro F1 `0.9856`) held-out test (`n = 207`)**: **96.62% accuracy**, **0.9660 macro F1**, **14.46 ms** QNode latency.
  - Multi-seed held-out test results: seed `42` → `94.20%`, seed `101` → `96.62%`, seed `2026` → `96.62%` (mean **95.81%** across 3 seeds).
  - **Honest scientific interpretation**: Runs on PennyLane `default.qubit` classical statevector simulation and matches Classical `PCA(4)` LR/MLP (`96.62%` / `96.14%`) on the identical features — no quantum advantage claimed.
- **Inference & UI Sync**:
  - Updated `services/inference/app/predictor.py`, `services/inference/app/qml_advisor.py`, `frontend/src/pages/LoginPage.tsx`, and test suites to load v2.1 weights and live `n = 207` metrics dynamically.
  - **Verified**: `pytest` **16/16 passed**, `simulation-lab` **10/10 tests passed** (`tsc` 0 errors), live HTTP checks on `:8000` and `:5173` passed.
