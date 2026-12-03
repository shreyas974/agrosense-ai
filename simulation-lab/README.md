# AgroSense Simulation Lab — Shreyas

Two supported local simulation modes plus a standalone Python FastAPI inference & **Kanmani (ಕಣ್ಮಣಿ)** bilingual voice pipeline. Neither mode applies real agricultural chemicals or prescribes clinical/agronomic dosages.

## 1. Python FastAPI Inference + Real PlantVillage Pipeline

From the repository root:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r services/inference/requirements.txt

# Prepare deduplicated real PlantVillage Tomato dataset (stored in gitignored datasets/)
.venv/bin/python research/prepare_plantvillage.py --per-class 140

# Train Classical ResNet18 + PCA(4) baselines and 4-qubit PennyLane VQC (stored in gitignored checkpoints/)
.venv/bin/python research/classical/train_classical.py
.venv/bin/python research/quantum/train_quantum.py

# Start live inference & Kanmani service on 127.0.0.1:8000
.venv/bin/python -m uvicorn app.main:app --app-dir services/inference --host 127.0.0.1 --port 8000
```

See [research/MODEL_CARD.md](../research/MODEL_CARD.md) and [services/inference/README.md](../services/inference/README.md) for measured held-out test metrics, confusion matrices, circuit specs, and API error contracts.

## 2. Portable Browser 3D Simulation + Kanmani Voice UI (Ubuntu / Windows)

```bash
cd simulation-lab
npm ci
npm run dev
```

Open `http://localhost:3000`:
- **Live vs. Fixture Mode:** Automatically checks `http://127.0.0.1:8000/health`. When FastAPI is running, you can select unlabeled held-out PlantVillage test samples (`PV-TOM-*`) or upload a leaf JPEG to run live ResNet18 vs. 4-qubit PennyLane VQC inference. When offline, the UI visibly labels **Fixture mode** using the synthetic 4-feature models in `src/simulation/models.json`.
- **Kanmani (ಕಣ್ಮಣಿ) Commander:** Switch between `English (en)`, `ಕನ್ನಡ (kn)`, and `Bilingual (en + kn)` plus `[VOICE: FEMALE]` (Kanmani) and `[VOICE: MALE]` (Field Operator). Uses browser Web Speech API with automatic text fallback, strict `[AWAITING_TELEMETRY]` grounding, and structured JSON state output (`{"state","voice","lang","disease","action"}`).
- **Stage 4 Safety Gate:** Explicit operator confirmation at Base Camp is enabled by default before preparing any **SIMULATED** inert virtual formulation (`SIM-A` / `SIM-B` / `SIM-C`) and redeploying to the target plant.

## 3. Gazebo Harmonic Live Physics (Ubuntu)

Requirements on Ubuntu: Gazebo Harmonic 8.15, Python 3, `gz.transport13`, `gz.msgs10`, NumPy, Pillow. Start from `simulation-lab/`:

```bash
python3 gazebo/run.py
```

`run.py` regenerates `gazebo/farmland.sdf` using `gazebo/upgrade_world.py` (portable relative asset URIs `assets/soil.png` and `assets/leaf.obj`, curved leaf meshes, irrigation lines, fences, camp workbench, unlisted `unexpected_field_crate` obstacle at `(-6, -3.0)`, 360° `gpu_lidar`, and dual 4-DOF articulated arms with 8 revolute joints), launches `gz sim -s` + `gz sim -g`, and starts `gazebo/controller.py` on `http://127.0.0.1:8765`.

- **Navigation:** `gazebo/navigation.py` runs 2D A* occupancy planning combining known crop keep-outs with live LiDAR endpoints, replanning around the unlisted crate obstacle and halting on stale LiDAR, lost pose feedback, or unreachable goals. Localization uses Gazebo reference pose feedback (not SLAM).
- **Kanmani Dashboard:** `gazebo/dashboard.html` displays the live LiDAR point cloud, planned A* path, dual-arm joint angles, Classical vs. Quantum scores, bilingual EN/KN Kanmani status with Female/Male TTS, and the structured JSON state block.

## Verification Commands

```bash
# Browser simulation typecheck, unit tests, and production build
cd simulation-lab && npm run typecheck && npm test && npm run build

# Gazebo world SDF validation and A* planner unit tests
gz sdf -k simulation-lab/gazebo/farmland.sdf
.venv/bin/pytest -v simulation-lab/tests/test_navigation.py

# FastAPI inference & Kanmani unit + live trained-checkpoint integration tests
PYTHONPATH=services/inference .venv/bin/pytest -v services/inference/tests/
```
