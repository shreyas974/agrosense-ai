# SmartFarm AI — Backend Status Report (Firebase + Vercel Migration)

**Backend Architecture:** Python FastAPI (`2.0.0-firebase`) with Firebase Authentication, Cloud Firestore, Firebase Storage, Serverless-Safe Robot State Persistence, and Vercel Deployment Configuration.  
**Frontend Status:** `smartfarm-ai/frontend/` was **not modified** during this backend migration.

---

## 1. Feature Implementation & Verification Matrix

> **Honesty Rule:** Features verified only against mocked Firebase SDKs or local SQLite fallback are explicitly marked as **Implemented & Unit/Mock-Tested (Pending Live Cloud Verification)** rather than live-cloud verified.

| Area | Status | Actual File Locations | Verification Performed |
| --- | --- | --- | --- |
| **API Routes (FastAPI)** | **Implemented & Tested** | `backend/app/main.py`, `backend/app/routes/*.py` | Tested via FastAPI `TestClient` (`7 passed`) and live `uvicorn` HTTP checks (`/api/health`, `/api/auth/me`). |
| **AI Disease Detection (Classical, Quantum, Hybrid)** | **Implemented & Tested** | `backend/app/ai/preprocessing.py`, `classical_model.py`, `quantum_model.py`, `hybrid_model.py`, `predictor.py` | Tested across all 3 models (`classical`, `quantum`, `hybrid`) in `test_api.py`. Demo predictors are explicitly flagged (`is_demo_predictor=True`). |
| **Treatment Advisory (Non-Prescriptive IPM)** | **Implemented & Tested** | `backend/app/services/treatment_service.py`, `backend/app/routes/treatment.py` | Tested in `test_api.py` (`test_treatment_recommend_and_settings`). |
| **Request & Image Validation** | **Implemented & Tested** | `backend/app/schemas/api_schemas.py`, `backend/app/routes/detect.py`, `backend/app/ai/preprocessing.py` | Tested invalid image bytes (`400`), invalid `model_type` (`422`), and Pydantic field bounds. |
| **Firebase Authentication** | **Implemented & Mock-Tested (Pending Live Firebase Project)** | `backend/app/firebase_client.py`, `backend/app/auth/firebase_auth.py`, `backend/app/routes/auth_routes.py` | Tested `401` (missing/invalid token), `200` (mocked Firebase JWT claims), and `503` on live `uvicorn` when credentials are unconfigured. **Not yet tested against live Firebase Auth tokens** (no service account configured). |
| **Role-Based Authorization (RBAC) & Safety Gate** | **Implemented & Tested** | `backend/app/auth/firebase_auth.py`, `backend/app/routes/robot.py`, `history.py`, `settings_routes.py`, `backend/app/robot/state_machine.py` | Tested `403` for `farmer` on `/api/robot/start` & `/api/settings`, `403` for `agronomist` on `authorize_treatment`, `uid`-scoped `/api/history`, and `200` for `operator`. |
| **Cloud Firestore Persistence** | **Implemented & Fake-Tested (Pending Live Firestore)** | `backend/app/database/firestore_store.py`, `backend/app/models/db_models.py`, `firestore.rules` | Tested all CRUD, seeding, metrics, and queries against `FakeFirestoreClient` in `test_api.py`. **Not yet tested against a live Cloud Firestore database.** |
| **Firebase Storage Upload** | **Implemented & Fake-Tested (Pending Live Bucket)** | `backend/app/services/storage_service.py`, `backend/app/services/detection_service.py`, `storage.rules` | Tested upload path (`leaf-images/{uid}/...`) and signed URL generation against `FakeStorageBucket` in `test_api.py`. **Not yet tested against a live GCS/Firebase Storage bucket.** |
| **Serverless-Safe 11-State Robot Controller** | **Implemented & Tested** | `backend/app/robot/state_machine.py` | Tested timestamp-driven progression across simulated serverless cold-starts (`AutonomousRobotController` fresh instances) using persisted `robot_state` storage. |
| **Vercel Deployment Config** | **Configured & Locally Verified (Not Deployed)** | `vercel.json`, `api/index.py`, `requirements.txt` | Validated `vercel.json` schema/rewrites and imported `api.index:app` (`FastAPI`, 12 routes) with `SERVERLESS_MODE=true`. **Not deployed to Vercel** (`vercel` CLI is not installed in this environment). |

---

## 2. API Endpoints & Authorization Matrix

| Method | Path | Auth Required | Allowed Roles | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/` | No | Public | Service metadata |
| `GET` | `/api/health` | No | Public | Health, datastore mode, and non-secret Firebase diagnostics |
| `GET` | `/api/auth/me` | Yes | Any authenticated | Returns verified Firebase `uid`, `email`, and `role` |
| `POST` | `/api/detect` | Yes | `farmer`, `agronomist`, `operator`, `admin` | Validates leaf image, uploads to Firebase Storage, runs AI model, persists record |
| `POST` | `/api/treatment/recommend` | Yes | `farmer`, `agronomist`, `operator`, `admin` | Returns expert-aligned IPM advisory & checklist |
| `POST` | `/api/robot/start` | Yes | `operator`, `agronomist`, `admin` | Starts 11-state mission and persists task & robot state |
| `GET` | `/api/robot/status` | Yes | Any authenticated | Syncs elapsed serverless transitions & returns live telemetry |
| `GET` | `/api/robot/jobs` | Yes | Any authenticated | Lists robot tasks (scoped to `uid` for `farmer`) |
| `POST` | `/api/robot/command` | Yes | `operator`, `agronomist`, `admin` (`authorize_treatment`: `operator`, `admin` only) | Executes `authorize_treatment`, `emergency_stop`, `reset`, `pause`, `resume`, `step` |
| `GET` | `/api/dashboard/summary` | Yes | Any authenticated | Aggregated metrics & recent activity (scoped for `farmer`) |
| `GET` | `/api/history` | Yes | Any authenticated | Detections, treatments, robot tasks, and crops catalog (scoped for `farmer`) |
| `GET` | `/api/settings` | Yes | Any authenticated | Returns AI, robot, and backend settings |
| `POST` | `/api/settings` | Yes | `operator`, `admin` | Persists active AI model & step interval |

---

## 3. Environment Variables Required for Live Firebase + Vercel

Configure these in `smartfarm-ai/backend/.env` (locally) or in **Vercel Project → Settings → Environment Variables** (never commit credentials):

```env
STORAGE_BACKEND=firestore
AUTH_REQUIRED=true
SERVERLESS_MODE=true
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_STORAGE_BUCKET=your-firebase-project-id.appspot.com
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
CORS_ORIGINS=https://your-vercel-app.vercel.app
```

> **Note for Teammates (Frontend Integration):** Because `smartfarm-ai/frontend/` was intentionally left untouched, its Axios client (`frontend/src/services/api.js`) does not yet attach `Authorization: Bearer <firebase_id_token>`. To test the existing frontend locally before adding Firebase Web SDK login, temporarily set `AUTH_REQUIRED=false` in `backend/.env`.

---

## 4. Known Deployment Notes & Next Verification Steps

1. **Live Firebase Verification:** Provide a real Firebase service account (`FIREBASE_SERVICE_ACCOUNT_JSON` or `FIREBASE_SERVICE_ACCOUNT_PATH`), `FIREBASE_PROJECT_ID`, and `FIREBASE_STORAGE_BUCKET`, then verify `GET /api/health` shows `firebase.firestore_connected: true` and `firebase.storage_connected: true`.
2. **Vercel Bundle Size Check:** `backend/requirements.txt` includes `numpy`, `scipy`, `scikit-learn`, `pillow`, and `firebase-admin`. When running `vercel deploy`, confirm the Python serverless bundle remains within Vercel's 250 MB unzipped function limit (if exceeded, split heavy ML inference to a dedicated Python host or optimize scientific dependencies).
3. **Frontend Auth Wiring:** Teammate owning frontend should add Firebase Web SDK login and attach the ID token to `Authorization: Bearer <token>` headers in Axios.
