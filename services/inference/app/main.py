"""FastAPI inference, unified WebSocket bridge (/ws/kanmani), and Kanmani TTS server.

Startup (from repo root):
  .venv/bin/python -m uvicorn app.main:app --app-dir services/inference --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import base64
import binascii
import os
import secrets
import uuid
from typing import Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from .auth import AuthManager, AuthResponse, LoginRequest, RegisterRequest, UserProfile
from .bridge import KanmaniBridgeHub
from .farm_fixtures import create_farm_fixtures_router
from .kanmani import KANMANI_SYSTEM_PROMPT, generate_kanmani_report
from .predictor import MAX_IMAGE_BYTES, PlantVillageInferenceEngine
from .qml_advisor import KanmaniChatRequest, KanmaniChatResponse, answer_farming_question
from .schemas import (
    SCHEMA_VERSION,
    HealthResponse,
    KanmaniAudioRequest,
    KanmaniReportRequest,
    KanmaniReportResponse,
    PredictJsonRequest,
    PredictResponse,
)
from .tts import BilingualTTSEngine, TTSUnavailableError

DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8765",
    "http://127.0.0.1:8765",
]


def _allowed_origins() -> list[str]:
    env_val = os.environ.get("AGROSENSE_CORS_ORIGINS")
    if not env_val:
        return DEFAULT_ALLOWED_ORIGINS
    return [o.strip() for o in env_val.split(",") if o.strip()]


def _verify_optional_token(authorization: str | None = Header(default=None)) -> None:
    expected = os.environ.get("INFERENCE_API_TOKEN")
    if not expected:
        return
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token.")
    provided = authorization[len("Bearer ") :]
    if not secrets.compare_digest(provided, expected):
        raise HTTPException(status_code=403, detail="Invalid inference token.")


def create_app(
    engine: PlantVillageInferenceEngine | None = None,
    tts_engine: BilingualTTSEngine | None = None,
    auth_manager: AuthManager | None = None,
) -> FastAPI:
    app = FastAPI(
        title="AgroSense AI · Kanmani Unified Inference, Auth, Voice & Robotics Bridge",
        version="1.2.0",
        description=(
            "Trained Classical ResNet18 + 4-qubit PennyLane VQC plant leaf inference, "
            "JWT authentication, conversational Kannada/English Kanmani QML Farming Brain & TTS, "
            "Gazebo live telemetry bridge, and real-time WebSocket stream (/ws/kanmani)."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=_allowed_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Request-Id"],
        expose_headers=["X-Kanmani-Voice", "X-Kanmani-Lang"],
    )

    resolved_engine = engine if engine is not None else PlantVillageInferenceEngine()
    app.state.engine = resolved_engine
    app.state.tts = tts_engine if tts_engine is not None else BilingualTTSEngine()
    app.state.bridge = KanmaniBridgeHub(resolved_engine)
    app.state.auth = auth_manager if auth_manager is not None else AuthManager()
    app.include_router(create_farm_fixtures_router())

    @app.get("/health", response_model=HealthResponse)
    @app.get("/api/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return app.state.engine.health()

    @app.post("/api/auth/register", response_model=AuthResponse)
    def auth_register(payload: RegisterRequest) -> AuthResponse:
        return app.state.auth.register(payload)

    @app.post("/api/auth/login", response_model=AuthResponse)
    def auth_login(payload: LoginRequest) -> AuthResponse:
        return app.state.auth.login(payload)

    @app.get("/api/auth/me", response_model=UserProfile)
    def auth_me(authorization: str | None = Header(default=None)) -> UserProfile:
        return app.state.auth.get_user_from_header(authorization)

    @app.get("/v1/training-metrics")
    @app.get("/api/training/metrics")
    def training_metrics() -> dict[str, Any]:
        path = app.state.engine.repo_root / "research" / "training_metrics.json"
        if not path.exists():
            raise HTTPException(status_code=404, detail="Training curves not found; run training scripts.")
        import json

        return json.loads(path.read_text(encoding="utf-8"))

    @app.post("/api/kanmani/chat", response_model=KanmaniChatResponse)
    async def kanmani_chat(payload: KanmaniChatRequest) -> KanmaniChatResponse:
        hub: KanmaniBridgeHub = app.state.bridge
        return await answer_farming_question(payload, hub.snapshot())

    @app.post("/api/assistant/query")
    async def assistant_query(request: Request) -> dict[str, Any]:
        body = await request.json()
        transcript = str(body.get("transcript") or body.get("message") or "").strip()
        if not transcript:
            raise HTTPException(status_code=400, detail="Missing transcript.")
        raw_lang = str(body.get("language") or body.get("lang") or "en").lower()
        locked_lang = "kn" if raw_lang.startswith("kn") else "en"
        raw_voice = str(body.get("voice") or "FEMALE").upper()
        voice = "MALE" if raw_voice == "MALE" else "FEMALE"
        hub: KanmaniBridgeHub = app.state.bridge
        ans = await answer_farming_question(
            KanmaniChatRequest(message=transcript, lang=locked_lang, voice=voice),
            hub.snapshot(),
        )
        return {
            "reply": ans.reply,
            "spokenText": ans.spokenText,
            "language": locked_lang,
            "voice": ans.voice,
            "intent": ans.topic,
            "source": ans.source,
            "actionBlock": ans.actionBlock,
        }

    @app.post("/api/predict/disease")
    async def predict_disease_compat(request: Request) -> dict[str, Any]:
        """Compatibility route for Laxmi's frontend PredictionSuite backed by real PlantVillage ML."""
        eng: PlantVillageInferenceEngine = app.state.engine
        hub: KanmaniBridgeHub = app.state.bridge
        form = await request.form()
        upload = form.get("file") or form.get("image")
        preset_id = str(form.get("presetId") or "").strip()
        sample_id: str | None = None

        if upload is not None and hasattr(upload, "read"):
            raw_bytes = await upload.read()
        else:
            samples = eng.list_public_samples()
            if not samples:
                raise HTTPException(status_code=503, detail="No PlantVillage sample available.")
            idx = sum(ord(ch) for ch in preset_id) % len(samples) if preset_id else 0
            sample_id = samples[idx]["sampleId"]
            raw_bytes = eng.get_sample_image_bytes(sample_id)

        try:
            pred = eng.predict_image(
                raw_bytes,
                request_id=f"ui-{uuid.uuid4().hex[:10]}",
                observation_id=f"ui-obs-{uuid.uuid4().hex[:8]}",
                plant_id="T-01",
                sample_id=sample_id,
                lang="en",
                voice="FEMALE",
            )
            hub.apply_prediction(pred.model_dump())
            await hub.broadcast()
        except OverflowError as exc:
            raise HTTPException(status_code=413, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        is_healthy = pred.predictedClass == "tomato_healthy"
        is_uncertain = pred.predictedClass == "uncertain"
        q_conf_pct = round(pred.quantum.confidence * 100.0, 1)
        c_conf_pct = round(pred.classical.confidence * 100.0, 1)
        severity = "Low" if is_healthy else ("Moderate" if is_uncertain else "High")
        symptoms_map = {
            "tomato_bacterial_spot": "Small water-soaked dark lesions on foliage and stems.",
            "tomato_early_blight": "Concentric brown target-spot rings with yellow chlorotic halo on lower foliage.",
            "tomato_late_blight": "Irregular dark water-soaked blight patches spreading rapidly under humid conditions.",
            "tomato_healthy": "Uniform chlorophyll density with no visible necrotic or chlorotic lesions.",
            "uncertain": "Insufficient visual certainty or model discrepancy; manual agronomic review advised.",
        }
        remedies = [
            "Inspect lower tomato foliage and prune heavily infected leaves to improve airflow.",
            "Switch to morning root-zone drip irrigation to keep canopy dry overnight.",
            "Verify diagnosis with a local agricultural extension officer before applying any field treatment.",
        ]
        return {
            "diagnosis": f"{pred.displayNameEn} (Primary Quantum VQC)",
            "detectedCrop": "Tomato (PlantVillage)",
            "confidencePct": q_conf_pct,
            "severity": severity,
            "affectedAreaPct": 0 if is_healthy else (15 if is_uncertain else 28),
            "symptoms": (
                f"{symptoms_map.get(pred.predictedClass, '')} "
                f"[4-Qubit Quantum VQC: {pred.quantum.displayNameEn} ({q_conf_pct}%) · "
                f"Classical ResNet18 ref: {pred.classical.displayNameEn} ({c_conf_pct}%) · {pred.agreement.upper()}]"
            ),
            "treatmentProtocol": remedies,
            "modelVersion": f"{pred.quantum.modelVersion} (Primary · 84 params)",
            "disease": pred.displayNameEn,
            "diseaseKn": pred.displayNameKn,
            "predictedClass": pred.predictedClass,
            "confidence": q_conf_pct,
            "agreement": pred.agreement,
            "classical": pred.classical.model_dump(),
            "quantum": pred.quantum.model_dump(),
            "latencyMs": pred.latencyMs,
            "remedies": remedies,
            "provenance": pred.provenance,
        }

    @app.get("/v1/metrics", dependencies=[Depends(_verify_optional_token)])
    def metrics() -> dict[str, Any]:
        hub: KanmaniBridgeHub = app.state.bridge
        if hub.benchmark is None:
            raise HTTPException(status_code=404, detail="Evaluation report not found.")
        return hub.benchmark

    @app.get("/v1/bridge/state", dependencies=[Depends(_verify_optional_token)])
    def bridge_state() -> dict[str, Any]:
        hub: KanmaniBridgeHub = app.state.bridge
        return hub.snapshot()

    @app.get("/v1/samples", dependencies=[Depends(_verify_optional_token)])
    def list_samples() -> dict[str, Any]:
        samples = app.state.engine.list_public_samples()
        return {
            "schemaVersion": SCHEMA_VERSION,
            "count": len(samples),
            "note": "Held-out PlantVillage test image references; ground-truth labels are never exposed to inference.",
            "samples": samples,
        }

    @app.get("/v1/samples/{sample_id}/image", dependencies=[Depends(_verify_optional_token)])
    def get_sample_image(sample_id: str) -> Response:
        try:
            raw = app.state.engine.get_sample_image_bytes(sample_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return Response(content=raw, media_type="image/jpeg")

    @app.post("/v1/predict", response_model=PredictResponse, dependencies=[Depends(_verify_optional_token)])
    async def predict(request: Request) -> PredictResponse:
        eng: PlantVillageInferenceEngine = app.state.engine
        hub: KanmaniBridgeHub = app.state.bridge
        content_type = (request.headers.get("content-type") or "").lower()
        req_id_header = request.headers.get("x-request-id")

        raw_bytes: bytes
        observation_id: str
        plant_id: str
        sample_id: str | None = None
        request_id: str
        lang: Any = "en"
        voice: Any = "FEMALE"

        if content_type.startswith("multipart/form-data"):
            form = await request.form()
            upload = form.get("image") or form.get("file")
            if upload is None or not hasattr(upload, "read"):
                raise HTTPException(status_code=400, detail="Missing 'image' file in multipart upload.")
            raw_bytes = await upload.read()
            if len(raw_bytes) > MAX_IMAGE_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail=f"Uploaded image exceeds {MAX_IMAGE_BYTES} byte limit.",
                )
            observation_id = str(form.get("observationId") or f"obs-{uuid.uuid4().hex[:10]}")
            plant_id = str(form.get("plantId") or "T-01")
            request_id = str(form.get("requestId") or req_id_header or f"req-{uuid.uuid4().hex[:12]}")
            lang = str(form.get("lang") or "en")
            voice = str(form.get("voice") or "FEMALE")
            if lang not in ("en", "kn", "both"):
                raise HTTPException(status_code=422, detail="Invalid lang; expected en, kn, or both.")
            if voice not in ("FEMALE", "MALE"):
                raise HTTPException(status_code=422, detail="Invalid voice; expected FEMALE or MALE.")
        elif content_type.startswith("application/json"):
            try:
                body = await request.json()
            except Exception as exc:
                raise HTTPException(status_code=400, detail="Invalid JSON payload.") from exc
            try:
                parsed = PredictJsonRequest.model_validate(body)
            except ValidationError as exc:
                raise HTTPException(status_code=422, detail=exc.errors()) from exc

            observation_id = parsed.observationId
            plant_id = parsed.plantId
            sample_id = parsed.sampleId
            request_id = parsed.requestId or req_id_header or f"req-{uuid.uuid4().hex[:12]}"
            lang = parsed.lang
            voice = parsed.voice

            if parsed.sampleId and parsed.imageBase64:
                raise HTTPException(status_code=400, detail="Provide either sampleId or imageBase64, not both.")
            if parsed.sampleId:
                try:
                    raw_bytes = eng.get_sample_image_bytes(parsed.sampleId)
                except KeyError as exc:
                    raise HTTPException(status_code=404, detail=str(exc)) from exc
            elif parsed.imageBase64:
                if len(parsed.imageBase64) > int(MAX_IMAGE_BYTES * 1.4):
                    raise HTTPException(status_code=413, detail="Base64 image exceeds maximum allowed size.")
                try:
                    raw_bytes = base64.b64decode(parsed.imageBase64, validate=True)
                except (binascii.Error, ValueError) as exc:
                    raise HTTPException(status_code=400, detail="Invalid base64 image payload.") from exc
            else:
                raise HTTPException(status_code=400, detail="Either sampleId or imageBase64 is required.")
        else:
            raise HTTPException(
                status_code=415,
                detail="Unsupported Content-Type. Use multipart/form-data or application/json.",
            )

        try:
            result = eng.predict_image(
                raw_bytes,
                request_id=request_id,
                observation_id=observation_id,
                plant_id=plant_id,
                sample_id=sample_id,
                lang=lang,
                voice=voice,
            )
            hub.apply_prediction(result.model_dump())
            await hub.broadcast()
            return result
        except OverflowError as exc:
            raise HTTPException(status_code=413, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @app.post("/v1/kanmani/report", response_model=KanmaniReportResponse, dependencies=[Depends(_verify_optional_token)])
    def kanmani_report(payload: KanmaniReportRequest) -> KanmaniReportResponse:
        return generate_kanmani_report(payload)

    @app.post("/v1/kanmani/audio", dependencies=[Depends(_verify_optional_token)])
    async def kanmani_audio(payload: KanmaniAudioRequest) -> Response:
        tts: BilingualTTSEngine = app.state.tts
        try:
            mp3_bytes, voice_id, eff_lang = await tts.synthesize_mp3(
                payload.text,
                lang=payload.lang,
                voice=payload.voice,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except TTSUnavailableError as exc:
            raise HTTPException(
                status_code=503,
                detail=f"{exc} Use browser Web Speech API fallback.",
            ) from exc

        return Response(
            content=mp3_bytes,
            media_type="audio/mpeg",
            headers={
                "X-Kanmani-Voice": voice_id,
                "X-Kanmani-Lang": eff_lang,
                "Cache-Control": "no-store",
            },
        )

    @app.get("/v1/kanmani/prompt")
    def kanmani_prompt() -> dict[str, str]:
        return {
            "schemaVersion": SCHEMA_VERSION,
            "assistant": "Kanmani (ಕಣ್ಮಣಿ)",
            "systemPrompt": KANMANI_SYSTEM_PROMPT,
        }

    @app.get("/v1/gazebo/camera.jpg", dependencies=[Depends(_verify_optional_token)])
    async def gazebo_camera_proxy() -> Response:
        hub: KanmaniBridgeHub = app.state.bridge
        try:
            async with httpx.AsyncClient(timeout=1.5) as client:
                r = await client.get(f"{hub.gazebo_url}/camera.jpg")
                if r.status_code != 200 or not r.content:
                    raise HTTPException(status_code=503, detail="Gazebo camera frame unavailable.")
                return Response(content=r.content, media_type="image/jpeg", headers={"Cache-Control": "no-store"})
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Gazebo camera unreachable: {exc}") from exc

    @app.post("/api/mission/start", dependencies=[Depends(_verify_optional_token)])
    async def api_mission_start(mode: str = Query(default="inspect", pattern="^(inspect|start|return-camp)$")) -> dict[str, Any]:
        hub: KanmaniBridgeHub = app.state.bridge
        try:
            async with httpx.AsyncClient(timeout=2.5) as client:
                r = await client.post(f"{hub.gazebo_url}/{mode}")
                if r.status_code != 200:
                    raise HTTPException(status_code=r.status_code, detail=r.text)
                return {"ok": True, "mode": mode, "gazebo": r.text}
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Gazebo controller unreachable: {exc}") from exc

    @app.post("/api/mission/return-camp", dependencies=[Depends(_verify_optional_token)])
    async def api_mission_return_camp() -> dict[str, Any]:
        return await api_mission_start(mode="return-camp")

    @app.post("/api/mission/stop", dependencies=[Depends(_verify_optional_token)])
    async def api_mission_stop() -> dict[str, Any]:
        hub: KanmaniBridgeHub = app.state.bridge
        try:
            async with httpx.AsyncClient(timeout=2.5) as client:
                r = await client.post(f"{hub.gazebo_url}/stop")
                return {"ok": r.status_code == 200, "gazebo": r.text}
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Gazebo controller unreachable: {exc}") from exc

    @app.post("/api/voice/config", dependencies=[Depends(_verify_optional_token)])
    async def api_voice_config(payload: dict[str, Any]) -> dict[str, Any]:
        hub: KanmaniBridgeHub = app.state.bridge
        lang = payload.get("lang")
        voice = payload.get("voice")
        if lang is not None and lang not in ("en", "kn", "both"):
            raise HTTPException(status_code=422, detail="Invalid lang; expected en, kn, or both.")
        if voice is not None and voice not in ("FEMALE", "MALE"):
            raise HTTPException(status_code=422, detail="Invalid voice; expected FEMALE or MALE.")
        if lang:
            hub.state["lang"] = lang
        if voice:
            hub.state["voice"] = voice
        hub._refresh_kanmani_report()
        await hub.broadcast()
        return {"lang": hub.state["lang"], "voice": hub.state["voice"], "kanmani": hub.state["kanmani"]}

    @app.post("/api/speak", dependencies=[Depends(_verify_optional_token)])
    async def api_speak(payload: KanmaniAudioRequest) -> Response:
        return await kanmani_audio(payload)

    async def _handle_ws(ws: WebSocket) -> None:
        expected = os.environ.get("INFERENCE_API_TOKEN")
        if expected:
            token = ws.query_params.get("token") or ""
            if not secrets.compare_digest(token, expected):
                await ws.close(code=4401)
                return

        hub: KanmaniBridgeHub = app.state.bridge
        await hub.connect(ws)
        try:
            while True:
                msg = await ws.receive_json()
                if isinstance(msg, dict):
                    await hub.handle_client_message(ws, msg)
        except WebSocketDisconnect:
            hub.disconnect(ws)
        except Exception:
            hub.disconnect(ws)

    @app.websocket("/ws/kanmani")
    async def ws_kanmani(ws: WebSocket) -> None:
        await _handle_ws(ws)

    @app.websocket("/ws/telemetry")
    async def ws_telemetry(ws: WebSocket) -> None:
        await _handle_ws(ws)

    return app


app = create_app()
