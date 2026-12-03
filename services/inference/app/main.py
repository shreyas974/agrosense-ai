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

from .bridge import KanmaniBridgeHub
from .kanmani import KANMANI_SYSTEM_PROMPT, generate_kanmani_report
from .predictor import MAX_IMAGE_BYTES, PlantVillageInferenceEngine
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
) -> FastAPI:
    app = FastAPI(
        title="AgroSense AI · Kanmani Unified Inference & Robotics Bridge",
        version="1.1.0",
        description=(
            "Trained Classical ResNet18 + 4-qubit PennyLane VQC plant leaf inference, "
            "bilingual (English/Kannada) Kanmani voice & TTS engine, Gazebo telemetry bridge, "
            "and real-time WebSocket stream (/ws/kanmani)."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=_allowed_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Request-Id"],
        expose_headers=["X-Kanmani-Voice", "X-Kanmani-Lang"],
    )

    resolved_engine = engine if engine is not None else PlantVillageInferenceEngine()
    app.state.engine = resolved_engine
    app.state.tts = tts_engine if tts_engine is not None else BilingualTTSEngine()
    app.state.bridge = KanmaniBridgeHub(resolved_engine)

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return app.state.engine.health()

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
    async def api_mission_start(mode: str = Query(default="inspect", pattern="^(inspect|start)$")) -> dict[str, Any]:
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
