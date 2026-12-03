# AgroSense AI — Python Inference & Kanmani Service

Owned by **Shreyas** (`shreyas/ai-qml-simulation`). Implements Rulebook Sections 5, 6, 8, and 10: a standalone local FastAPI service for real PlantVillage Tomato leaf classification (Classical ResNet18 CNN vs. 4-qubit PennyLane VQC) and bilingual **Kanmani (ಕಣ್ಮಣಿ)** mission reporting.

## Startup (Ubuntu / Windows)

From the repository root:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r services/inference/requirements.txt
.venv/bin/python -m uvicorn app.main:app --app-dir services/inference --host 127.0.0.1 --port 8000
```

## Optional Environment Variables

- `INFERENCE_API_TOKEN`: When set, `/v1/*` routes require `Authorization: Bearer <token>`. Leave unset for local loopback demos.
- `AGROSENSE_CORS_ORIGINS`: Comma-separated allowed origins (defaults to `http://localhost:3000,http://127.0.0.1:3000,http://localhost:8765,http://127.0.0.1:8765`).
- `AGROSENSE_REPO_ROOT`: Override workspace root for locating `checkpoints/` and `datasets/`.

## Endpoints

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/health` | `GET` | Service readiness, loaded model versions, `modelMode` (`trained-plantvillage` or `fixture-unavailable`), device, classes, and limitations. |
| `/v1/metrics` | `GET` | Real held-out PlantVillage benchmark report (`research/evaluation_report.json`). |
| `/v1/bridge/state` | `GET` | Current unified bridge state snapshot (rover pose, stage, timeline, prediction, Kanmani report). |
| `/ws/kanmani` (`/ws/telemetry`) | `WS` | Real-time WebSocket stream uniting 5-stage mission state, Gazebo live telemetry, PlantVillage inference, and Kanmani bilingual voice updates. |
| `/v1/samples` | `GET` | Opaque held-out PlantVillage test sample IDs (`PV-TOM-*`) with **no ground-truth labels**. |
| `/v1/samples/{sample_id}/image` | `GET` | JPEG bytes for a validated catalog `sampleId`. |
| `/v1/gazebo/camera.jpg` | `GET` | Proxies live 640×480 RGB camera JPEG from local Gazebo controller (`127.0.0.1:8765`). |
| `/v1/predict` | `POST` | Runs both Classical ResNet18 (`512-d + LR`) and Quantum 4-qubit PennyLane VQC (`PCA(4)`) on a multipart `image` upload or JSON (`sampleId` or `imageBase64`). Never accepts URLs or ground-truth fields. |
| `/v1/kanmani/report` | `POST` | Generates bilingual (`en`, `kn`, `both`) Kanmani report with `[VOICE: FEMALE|MALE]` tone, TTS-clean text, `[AWAITING_TELEMETRY]` grounding, and structured JSON action block. |
| `/v1/kanmani/audio` (`/api/speak`) | `POST` | Synthesizes bilingual Kannada/English MP3 audio via `edge-tts` (`en-IN-NeerjaNeural`, `en-IN-PrabhatNeural`, `kn-IN-SapnaNeural`, `kn-IN-GaganNeural`) with HTTP `503` offline fallback for Web Speech API. |
| `/api/mission/start` & `/api/mission/stop` | `POST` | Forwards `inspect` / `start` / `stop` commands to the connected local Gazebo controller. |
| `/api/voice/config` | `POST` | Switches active language (`en`/`kn`/`both`) and voice persona (`FEMALE`/`MALE`) and broadcasts over WebSocket. |
| `/v1/kanmani/prompt` | `GET` | Returns the canonical Kanmani system prompt and guardrails. |

## Timeout & Error Expectations (for Jeeva's Backend Gateway)

- **Expected CPU latency:** ~25–60 ms end-to-end per image (ResNet18 + 4-qubit PennyLane VQC on CPU). Recommended gateway upstream timeout: `8,000 ms` (with readable unavailable state on timeout).
- **Payload limits:** Maximum image size `5 MB` (`413 Payload Too Large` above limit).
- **Validation errors:**
  - `400 Bad Request`: Corrupt/unreadable image bytes, empty upload, or invalid base64.
  - `401 / 403`: Missing or invalid Bearer token when `INFERENCE_API_TOKEN` is configured.
  - `404 Not Found`: Unknown `sampleId`.
  - `415 Unsupported Media Type`: Non-multipart / non-JSON request.
  - `422 Unprocessable Entity`: Invalid enum (`lang`, `voice`) or forbidden extra fields (e.g., hidden ground-truth label fields).
  - `503 Service Unavailable`: Trained checkpoints missing under `checkpoints/`.
- **Quality & uncertainty handling:** Blank, occluded, tiny (`< 32×32`), or severely blurred images return HTTP `200` with `predictedClass: "uncertain"` and `imageQuality.passed: false`. Low-confidence predictions or Classical/Quantum discrepancies without high classical confidence also return `predictedClass: "uncertain"`.

## Model Provenance & Limits

See [research/MODEL_CARD.md](../../research/MODEL_CARD.md) and [research/evaluation_report.json](../../research/evaluation_report.json) for measured held-out PlantVillage test metrics, confusion matrices, per-class recall, and multi-seed PennyLane circuit specs.

- Confidence scores are **uncalibrated** softmax probabilities.
- PennyLane executes via classical statevector simulation (`default.qubit`) and does **not** establish quantum advantage.
- Stage 4 formulations are strictly **SIMULATED** inert mixes (`SIM-A` / `SIM-B` / `SIM-C`) gated by explicit operator confirmation.

