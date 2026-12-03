# Kanmani (ಕಣ್ಮಣಿ) · AgroSense AI

**Simulation-first autonomous precision tomato inspection combining a 4-qubit PennyLane entangled quantum classifier, Gazebo Harmonic 8.15 robotics, a live 3D WebGL digital twin, Firebase Auth/Firestore, and bilingual Kannada/English voice guidance.**

- **Live Web App (Vercel Production):** [https://kanmani-agrosense.vercel.app](https://kanmani-agrosense.vercel.app)
- **Live 3D Rover Console:** [https://kanmani-agrosense.vercel.app/kanmani-rover](https://kanmani-agrosense.vercel.app/kanmani-rover)
- **Active Branch:** `shreyas/ai-qml-simulation`
- **Team Rulebook:** [docs/TEAM-RULEBOOK.md](docs/TEAM-RULEBOOK.md)

> **Scientific Scope & Simulation Boundary:** All quantum results are evaluated on PennyLane's `default.qubit` **classical statevector simulator** (no physical quantum hardware supremacy is claimed). Rover navigation, LiDAR, and bio-synthesis steps run in **Gazebo Harmonic 8.15** and browser WebGL simulation; model outputs are research evidence, not a validated clinical/agronomic prescription.

---

## 1. System Architecture (End-to-End)

```mermaid
flowchart LR
    subgraph Client["Frontend Web App (React 18 + Vite + TypeScript + Three.js + GSAP/Lenis)"]
        UI["Editorial Site (/, /work, /about, /contact)"]
        TWIN["3D Gazebo WebGL Digital Twin (/kanmani-rover)"]
        LAB["Quantum Disease Lab (/predict)"]
    end

    subgraph Cloud["Cloud Auth & Persistence (Firebase + Vercel)"]
        AUTH["Firebase Authentication (Email/Password)"]
        FS["Cloud Firestore (Owner-Only Security Rules)"]
        VERCEL["Vercel Production Hosting (SPA Rewrites)"]
    end

    subgraph Backend["Python Inference & Telemetry Gateway (FastAPI :8000)"]
        API["REST API (/v1/predict, /v1/training-metrics, /v1/samples)"]
        WS["WebSocket Bridge (/ws/kanmani @ 4 Hz)"]
        QML["Primary: 4-Qubit PennyLane VQC (84 params)"]
        CNN["Reference: ResNet18 Backbone + Classical Baselines"]
        RAG["Local Ollama RAG + EN/KN Neural TTS"]
    end

    subgraph Robotics["Gazebo Harmonic 8.15 Simulation (Ubuntu :8765)"]
        GZ["Agro Rover SDF (4-Wheel + Dual 4-DOF Arms)"]
        LIDAR["360° GPU LiDAR + Dynamic A* Replanner"]
        CAM["/kanmani/camera RGB Stream"]
    end

    Client <-->|HTTPS Auth + Inquiries| Cloud
    Client <-->|REST + 4 Hz WebSocket| Backend
    API --> CNN --> QML
    Backend <-->|HTTP/Pose/LiDAR/Camera| Robotics
```

---

## 2. Quantum Machine Learning Techniques Used

Kanmani's primary leaf pathology engine (`schemaVersion: 2.2`, `primaryInferenceModel: quantumVqc4Qubit`) uses a **hybrid classical-to-quantum transfer pipeline** designed to achieve maximum accuracy inside a strict 4-qubit bottleneck with **84 trainable parameters**.

### Pipeline Stages
1. **Zero-Leakage Dataset Curation (PlantVillage Tomato, 4 Classes):**
   - Source: `spMohanty/PlantVillage-Dataset@7f7ecc7e1e` (CC0 academic benchmark) across 4 tomato classes: `tomato_bacterial_spot`, `tomato_early_blight`, `tomato_healthy`, `tomato_late_blight`.
   - Exact SHA-256 and 64-bit perceptual **dHash deduplication** removes `11` near-duplicate images **before** stratified splitting (`975 train / 207 val / 207 untouched held-out test`).
   - Evaluation ground-truth labels are strictly isolated from inference endpoints.
2. **Transfer Feature Extraction & Train-Fitted Bottleneck:**
   - A fine-tuned **ResNet18 (`layer4 + fc`)** backbone extracts 512-dimensional leaf embeddings.
   - A **train-only fitted `PCA(4)`** + scaler compresses each leaf embedding to 4 real features $\mathbf{x} = (x_0, x_1, x_2, x_3)$ without touching validation or test data.
3. **Pérez-Salinas 4-Qubit Entangled Data-Re-Uploading VQC (PennyLane `0.42.3`):**
   - **Qubits / Layers:** `4` qubits, `4` re-uploading layers (`circuitDepth = 24`, `numGates = 48`).
   - **Trainable Data Re-Uploading Gate:** Every layer re-uploads the 4-d feature vector via trainable affine rotation angles:
     $$U_{\text{enc}}^{(\ell)}(\mathbf{x}) = \bigotimes_{q=0}^{3} R_Z(\phi_{\ell,q})\, R_Y(\alpha_{\ell,q} x_q + \theta_{\ell,q})$$
   - **Cyclic Ring Entanglement:** Each layer entangles all 4 qubits in a closed ring (`CNOT(0→1)`, `CNOT(1→2)`, `CNOT(2→3)`, `CNOT(3→0)`), enabling non-linear decision boundaries across feature pairs.
   - **8-Observable Quantum Readout:** Measures `4` single-qubit expectations $\langle Z_q \rangle$ and `4` nearest-neighbor two-qubit correlations $\langle Z_q \otimes Z_{(q+1)\bmod 4} \rangle$, mapped to 4 class logits via a compact linear readout (`36` readout params + `48` quantum gate params = **`84` total trainable parameters**).

```text
q0: ─┤ RY(α·x0+θ) ├─┤ RZ(φ) ├──●──────────────⊕── (×4 layers) ─┤ ⟨Z0⟩, ⟨Z0Z1⟩ ├
q1: ─┤ RY(α·x1+θ) ├─┤ RZ(φ) ├──⊕──●───────────│── (×4 layers) ─┤ ⟨Z1⟩, ⟨Z1Z2⟩ ├
q2: ─┤ RY(α·x2+θ) ├─┤ RZ(φ) ├─────⊕──●────────│── (×4 layers) ─┤ ⟨Z2⟩, ⟨Z2Z3⟩ ├
q3: ─┤ RY(α·x3+θ) ├─┤ RZ(φ) ├────────⊕──●─────●── (×4 layers) ─┤ ⟨Z3⟩, ⟨Z3Z0⟩ ├
```

---

## 3. Verified Held-Out Benchmarks & Graph Outputs (`v2.2`)

All metrics below are **verbatim recorded outputs** from `training-metrics.json` on the identical untouched `n = 207` held-out PlantVillage test split (`51` Bacterial Spot, `52` Early Blight, `52` Healthy, `52` Late Blight):

| Model | Feature Space | Trainable Params | Held-Out Test Accuracy | Macro-F1 | Circuit Latency |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **4-Qubit PennyLane VQC (Primary)** | Train-fitted PCA(4) | **84** (`48` Q + `36` readout) | **97.10%** (`201/207`) | **0.9709** | `15.34 ms` mean (`18.02 ms` p95) |
| **Classical ResNet18 Transfer (Reference)** | Full 512-d CNN | ~8.4M (`layer4+fc`) | **97.10%** (`201/207`) | **0.9709** | Classical CNN baseline |
| **Classical PCA-4 Logistic Regression** | Identical PCA(4) | 20 | 96.62% (`200/207`) | 0.9660 | Classical 4-d baseline |
| **Classical PCA-4 MLP** | Identical PCA(4) | ~132 | 96.14% (`199/207`) | 0.9611 | Classical 4-d baseline |

### Accuracy & Macro-F1 Comparison Graph
![Kanmani v2.2 QML vs Classical Benchmark](docs/assets/qml_vs_classical_benchmark.svg)

### Held-Out Test Confusion Matrices (`n = 207`)
![Kanmani v2.2 Held-Out Test Confusion Matrices](docs/assets/confusion_matrices_v22.svg)

- **Key Finding:** On the identical 4-dimensional PCA bottleneck, the **4-qubit Entangled Data-Re-Uploading VQC (`97.10%`) outperforms both Classical PCA-4 Logistic Regression (`96.62%`) and Classical PCA-4 MLP (`96.14%`)**, while matching the full ResNet18 transfer head (`97.10%`) with only **84 trainable parameters**.

---

## 4. Backend Services & Security Architecture

### FastAPI Inference & Robotics Bridge (`services/inference/`)
- **Primary Endpoints:**
  - `GET /health` — Service readiness & active model metadata.
  - `GET /v1/training-metrics` — Full recorded `v2.2` benchmark JSON (`default.qubit` circuit specs, confusion matrices, split counts).
  - `GET /v1/samples` & `GET /v1/samples/{sampleId}/image` — Unlabeled held-out PlantVillage test samples (ground-truth labels withheld).
  - `POST /v1/predict` — Runs **both** Primary 4-Qubit PennyLane VQC and Classical ResNet18 on an uploaded leaf image or held-out `sampleId`, returning per-class probabilities, agreement status (`agree` / `discrepancy` / `uncertain`), latency, and bilingual advisory text.
  - `WS /ws/kanmani` — 4 Hz real-time telemetry stream (Gazebo rover pose, 360° LiDAR point cloud, A* planned path, 8 arm joint angles, mission stage).
  - `GET /v1/gazebo/camera.jpg` — Live proxy of Gazebo Harmonic's `/kanmani/camera` RGB frame.
  - `POST /api/mission/start?mode=inspect|start|return-camp` & `POST /api/mission/stop` — Authenticated rover mission dispatch.
  - `POST /v1/advisor/ask` — Local Ollama RAG (`gemma3` / `qwen2.5`) + Edge/Indian neural TTS (`kn-IN Sapna / Gagan`, `en-IN Neerja / Prabhat`).

### Firebase Auth, Firestore & Storage Security (`neurobots-hub-7274`)
- **Authentication:** Firebase Email/Password Auth with password-reset support (`AuthContext.tsx` + `LoginPage.tsx`).
- **Firestore Security Rules (`firestore.rules`):** Strict owner-only access (`request.auth.uid == uid`), schema validation (`hasAll` + `hasOnly`), `email == request.auth.token.email`, immutable records (`update, delete: if false`), and global default deny-all.
- **Storage Security Rules (`storage.rules`):** Strict default deny-all (`allow read, write: if false`).
- **Secrets Discipline:** Zero hardcoded secrets in client source; `.env*` and `.vercel/` are gitignored; public client keys are documented in [frontend/.env.example](frontend/.env.example).

---

## 5. Gazebo Harmonic 8.15 Robotics & 3D WebGL Digital Twin

- **Gazebo World & Controller (`simulation-lab/gazebo/`):**
  - Portable SDF tomato-field world with 4 crop rows (`T-01`, `T-02`, `T-03`), Base Camp (`-9.0 m, 0.0 m`), and an unlisted corridor obstacle crate at `(-6.0 m, -3.0 m)`.
  - 4-wheel differential-drive rover with **360° GPU LiDAR**, dynamic **A\* obstacle replanner**, front canopy RGB camera (`/kanmani/camera`), and **dual 4-DOF articulated arms** (`8` live joint positions).
- **Interactive 3D WebGL Digital Twin (`frontend/src/components/GazeboDigitalTwin3D.tsx`):**
  - 1:1 Three.js farmland scene synced at 4 Hz with pre-allocated `Float32Array` LiDAR, A* ribbon, and breadcrumb buffers (zero per-frame allocations).
  - Multi-angle camera presets (`Orbit`, `Follow`, `Top`, `Base Camp`) + floating `/kanmani/camera` RGB Picture-in-Picture.
  - **Vercel Static Replay Mode:** When opened on Vercel without a local Gazebo backend, `/kanmani-rover` replays a real **220-frame recorded Gazebo Harmonic A\* mission** and **32 synchronized Gazebo `/kanmani/camera` RGB frames** alongside the exact `v2.2` benchmarks and 8 recorded PlantVillage predictions.

---

## 6. Frontend Design System & Motion Craft

- **Color System (OKLCH Optical Verdigris & Mineral Field-Lab):** 60-30-10 neutral-dominant palette (`--bg-canvas: #EEF3EC`, `--bg-surface: #F9FBF8`, `--text-primary: #121C14`, singular accent `--accent-primary: #0E5D5E`, dark optical specimen chamber `--specimen-bg: #0A1812`), 100% sRGB in-gamut and WCAG 2.1 AA/AAA verified (`4.5:1–16.79:1`).
- **Motion Stack:** Single-loop **Lenis** smooth scroll synced to **GSAP** (`ScrollTrigger` pinned narrative showcase, `Flip` filterable module grid, self-drawing SVG paths), gated on `prefers-reduced-motion: reduce`.
- **Responsive Design:** Verified for desktop (`1440×900`) and mobile (`390×844`) with `≥ 44px` mobile touch targets and `overflow-x: clip`.

---

## 7. Local Development & Deployment

### 1. Start Python FastAPI QML Server (`:8000`)
```bash
.venv/bin/python -m uvicorn app.main:app --app-dir services/inference --host 127.0.0.1 --port 8000
```

### 2. Start Gazebo Harmonic 8.15 Controller (`:8765`, Ubuntu)
```bash
GZ_IP=127.0.0.1 GZ_PARTITION=agrosense_local OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 \
  /usr/bin/python3 simulation-lab/gazebo/controller.py
```

### 3. Start Frontend Dev Server (`:5173`)
```bash
cd frontend
cp .env.example .env.local   # fill in your VITE_FIREBASE_* keys
npm install
npm run dev
```

### 4. Verify & Deploy
```bash
# Typecheck, lint (0 warnings), and production build
cd frontend && npm run typecheck && npm run lint && npm run build

# Deploy Firebase Firestore & Storage security rules
npx -y firebase-tools@latest deploy --only firestore:rules,storage --project neurobots-hub-7274

# Deploy frontend production build to Vercel
cd frontend && vercel deploy --prod --yes
```

---

## 8. Team Ownership

| Member | Responsibility | Branch |
| :--- | :--- | :--- |
| Jeeva | Backend, Firebase, API security, Vercel integration | `jeeva/backend` |
| Laxmi | Frontend, dashboard, accessibility, farmer interaction UI | `laxmi/frontend` |
| Chirag | Project design, UX flows, assets, documentation and demo scenarios | `chirag/project-design` |
| Shreyas | Simulation, AI models, QML research and integration | `shreyas/ai-qml-simulation` |

Read [docs/TEAM-RULEBOOK.md](docs/TEAM-RULEBOOK.md) before opening pull requests. Never commit `.env*` files, private keys, raw datasets, or model checkpoints.
