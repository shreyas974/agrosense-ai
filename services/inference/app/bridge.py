"""Unified real-time Kanmani bridge combining:
- WebSocket state broadcast (/ws/kanmani)
- 5-stage mission state machine (FIELD_SCAN -> DISEASE_DETECTION -> RETURN_TO_CAMP -> MEDICINE_PREP -> DEPLOY_TREATMENT)
- Kanmani bilingual report & structured JSON action block
- Live PlantVillage Classical CNN vs. Quantum VQC inference + held-out benchmark metrics
- Optional local Gazebo / ROS 2 controller telemetry bridge (http://127.0.0.1:8765/status)
"""

from __future__ import annotations

import asyncio
import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
from fastapi import WebSocket

from .kanmani import generate_kanmani_report
from .predictor import PlantVillageInferenceEngine
from .schemas import (
    SCHEMA_VERSION,
    Coordinates,
    KanmaniLang,
    KanmaniReportRequest,
    KanmaniStage,
    KanmaniVoice,
)

PIPELINE_STAGES: list[str] = [
    "FIELD_SCAN",
    "DISEASE_DETECTION",
    "RETURN_TO_CAMP",
    "MEDICINE_PREP",
    "DEPLOY_TREATMENT",
]

PIPELINE_TO_KANMANI_STAGE: dict[str, KanmaniStage] = {
    "IDLE": "MISSION_COMPLETE",
    "FIELD_SCAN": "STAGE_1_FIELD_SCAN",
    "DISEASE_DETECTION": "STAGE_2_DISEASE_DETECTION",
    "RETURN_TO_CAMP": "STAGE_3_RETURN_TO_CAMP",
    "MEDICINE_PREP": "STAGE_4_MEDICINE_PREPARATION",
    "DEPLOY_TREATMENT": "STAGE_5_DEPLOY_TO_TARGET",
    "MISSION_COMPLETE": "MISSION_COMPLETE",
    "EMERGENCY_STOP": "EMERGENCY_STOP",
}

PHASE_TO_PIPELINE_STAGE: dict[str, str] = {
    "idle": "IDLE",
    "outbound": "FIELD_SCAN",
    "scanning": "FIELD_SCAN",
    "returning": "RETURN_TO_CAMP",
    "analyzing": "DISEASE_DETECTION",
    "awaiting_confirmation": "RETURN_TO_CAMP",
    "mixing": "MEDICINE_PREP",
    "delivering": "DEPLOY_TREATMENT",
    "treating": "DEPLOY_TREATMENT",
    "complete": "MISSION_COMPLETE",
    "stopped": "EMERGENCY_STOP",
}

KANMANI_TO_PIPELINE_STAGE: dict[str, str] = {
    "STAGE_1_FIELD_SCAN": "FIELD_SCAN",
    "STAGE_2_DISEASE_DETECTION": "DISEASE_DETECTION",
    "STAGE_3_RETURN_TO_CAMP": "RETURN_TO_CAMP",
    "STAGE_4_MEDICINE_PREPARATION": "MEDICINE_PREP",
    "STAGE_5_DEPLOY_TO_TARGET": "DEPLOY_TREATMENT",
    "MISSION_COMPLETE": "MISSION_COMPLETE",
    "EMERGENCY_STOP": "EMERGENCY_STOP",
}


def build_timeline(active_stage: str) -> list[dict[str, str]]:
    if active_stage == "MISSION_COMPLETE":
        return [{"stage": s, "status": "done"} for s in PIPELINE_STAGES]
    if active_stage in ("IDLE", "EMERGENCY_STOP"):
        return [{"stage": s, "status": "pending"} for s in PIPELINE_STAGES]
    idx = PIPELINE_STAGES.index(active_stage) if active_stage in PIPELINE_STAGES else -1
    out: list[dict[str, str]] = []
    for i, s in enumerate(PIPELINE_STAGES):
        status = "done" if i < idx else "active" if i == idx else "pending"
        out.append({"stage": s, "status": status})
    return out


class KanmaniBridgeHub:
    def __init__(self, engine: PlantVillageInferenceEngine, repo_root: Path | None = None) -> None:
        self.engine = engine
        self.repo_root = repo_root or getattr(engine, "repo_root", Path(__file__).resolve().parents[3])
        self.gazebo_url = os.environ.get("GAZEBO_BRIDGE_URL", "http://127.0.0.1:8765").rstrip("/")
        self.clients: set[WebSocket] = set()
        self._poll_task: asyncio.Task[None] | None = None

        self.benchmark: dict[str, Any] | None = self._load_benchmark()
        self.state: dict[str, Any] = {
            "schemaVersion": SCHEMA_VERSION,
            "stage": "IDLE",
            "kanmaniStage": "MISSION_COMPLETE",
            "lang": "en",
            "voice": "FEMALE",
            "telemetrySource": "standby",
            "gazeboConnected": False,
            "rover": {
                "x": -9.0,
                "y": 0.0,
                "z": 0.0,
                "yaw": 0.0,
                "distance": 0.0,
                "phase": "idle",
                "target": "T-01",
                "cropSpecies": "Tomato",
                "moistureIndexSimulated": None,
                "scanCount": 0,
                "replans": 0,
                "frontClearance": 15.0,
                "arms": "Stowed",
                "joints": {},
                "lidar": [],
                "plannedPath": [],
                "cameraReady": False,
                "cameraFrames": 0,
            },
            "inspectionResults": [],
            "sample": None,
            "prediction": None,
            "confirmationGranted": False,
            "batchPct": 0.0,
            "dosePct": 0.0,
            "timeline": build_timeline("IDLE"),
            "benchmark": self.benchmark,
            "events": [],
            "updatedAtUtc": datetime.now(timezone.utc).isoformat(),
        }
        self._refresh_kanmani_report()

    def _load_benchmark(self) -> dict[str, Any] | None:
        report_path = self.repo_root / "research" / "evaluation_report.json"
        if not report_path.exists():
            return None
        try:
            return json.loads(report_path.read_text(encoding="utf-8"))
        except Exception:
            return None

    def _refresh_kanmani_report(self) -> None:
        stage = str(self.state["stage"])
        k_stage: KanmaniStage = PIPELINE_TO_KANMANI_STAGE.get(stage, "MISSION_COMPLETE")
        self.state["kanmaniStage"] = k_stage
        self.state["timeline"] = build_timeline(stage)

        rover = self.state["rover"]
        pred = self.state.get("prediction")
        sample = self.state.get("sample")

        req = KanmaniReportRequest(
            stage=k_stage,
            lang=self.state["lang"],
            voice=self.state["voice"],
            plantId=rover.get("target"),
            cropSpecies=rover.get("cropSpecies") or "Tomato",
            sampleId=(sample or {}).get("sampleId") or (pred or {}).get("sampleId"),
            coordinates=Coordinates(
                x=float(rover.get("x", -9.0)),
                y=float(rover.get("y", rover.get("z", 0.0))),
                z=float(rover.get("z", 0.0)),
            ),
            moistureIndex=rover.get("moistureIndexSimulated"),
            predictedClass=(pred or {}).get("predictedClass"),
            classicalClass=((pred or {}).get("classical") or {}).get("predictedClass"),
            classicalConfidence=((pred or {}).get("classical") or {}).get("confidence"),
            classicalLatencyMs=((pred or {}).get("classical") or {}).get("latencyMs"),
            quantumClass=((pred or {}).get("quantum") or {}).get("predictedClass"),
            quantumConfidence=((pred or {}).get("quantum") or {}).get("confidence"),
            quantumLatencyMs=((pred or {}).get("quantum") or {}).get("latencyMs"),
            agreement=(pred or {}).get("agreement"),
            confirmationGranted=bool(self.state.get("confirmationGranted", False)),
            mixProgressPct=float(self.state.get("batchPct", 0.0)),
            dispenseProgressPct=float(self.state.get("dosePct", 0.0)),
        )
        self.state["kanmani"] = generate_kanmani_report(req).model_dump()
        self.state["updatedAtUtc"] = datetime.now(timezone.utc).isoformat()

    def snapshot(self) -> dict[str, Any]:
        return json.loads(json.dumps(self.state))

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.add(ws)
        await ws.send_json({"type": "state", "data": self.snapshot()})
        self._ensure_poller()

    def disconnect(self, ws: WebSocket) -> None:
        self.clients.discard(ws)

    def _ensure_poller(self) -> None:
        if self._poll_task is None or self._poll_task.done():
            self._poll_task = asyncio.create_task(self._gazebo_poll_loop())

    async def broadcast(self) -> None:
        if not self.clients:
            return
        payload = {"type": "state", "data": self.snapshot()}
        dead: list[WebSocket] = []
        for ws in list(self.clients):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)

    async def poll_gazebo_once(self) -> bool:
        """Non-blocking probe of local Gazebo controller /status; degrades silently if offline."""
        try:
            async with httpx.AsyncClient(timeout=0.5) as client:
                res = await client.get(f"{self.gazebo_url}/status")
                if res.status_code != 200:
                    self.state["gazeboConnected"] = False
                    return False
                gz = res.json()
        except Exception:
            if self.state["gazeboConnected"]:
                self.state["gazeboConnected"] = False
                if self.state["telemetrySource"] == "gazebo-live":
                    self.state["telemetrySource"] = "standby"
                await self.broadcast()
            return False

        connected = bool(gz.get("connected", False))
        self.state["gazeboConnected"] = connected
        if connected:
            self.state["telemetrySource"] = "gazebo-live"
            k_info = gz.get("kanmani") or {}
            k_stage = str(k_info.get("state", "MISSION_COMPLETE"))
            self.state["stage"] = KANMANI_TO_PIPELINE_STAGE.get(k_stage, "IDLE")
            self.state["rover"].update(
                {
                    "x": float(gz.get("x", -9.0)),
                    "y": float(gz.get("y", 0.0)),
                    "z": float(gz.get("y", 0.0)),
                    "yaw": float(gz.get("yaw", 0.0)),
                    "phase": str(gz.get("phase", "idle")),
                    "target": str(gz.get("target", "T-01")),
                    "scanCount": int(gz.get("scanCount", 0)),
                    "replans": int(gz.get("replans", 0)),
                    "frontClearance": float(gz.get("frontClearance", 15.0)),
                    "arms": str(gz.get("arms", "Stowed")),
                    "running": bool(gz.get("running", False)),
                    "joints": gz.get("joints") or {},
                    "lidar": (gz.get("lidar") or [])[:240],
                    "plannedPath": gz.get("plannedPath") or [],
                    "cameraReady": bool(gz.get("cameraReady", False)),
                    "cameraFrames": int(gz.get("cameraFrames", 0)),
                }
            )
            self.state["inspectionResults"] = gz.get("inspectionResults") or []
            if self.state["inspectionResults"]:
                latest_insp = self.state["inspectionResults"][-1]
                paired = latest_insp.get("pairedDatasetPrediction")
                if paired:
                    self.state["prediction"] = paired
                    sid = latest_insp.get("sampleId")
                    if sid:
                        self.state["sample"] = {
                            "sampleId": sid,
                            "cropSpecies": "Tomato",
                            "imageUrl": f"/v1/samples/{sid}/image",
                        }
            self.state["batchPct"] = float(gz.get("batch", 0.0))
            self.state["dosePct"] = float(gz.get("dose", 0.0))
            self.state["events"] = (gz.get("events") or [])[-12:]
            self._refresh_kanmani_report()
            await self.broadcast()
        return connected

    async def _gazebo_poll_loop(self) -> None:
        while self.clients:
            await self.poll_gazebo_once()
            await asyncio.sleep(0.25)

    def apply_prediction(self, pred_dict: dict[str, Any]) -> None:
        self.state["prediction"] = pred_dict
        sid = pred_dict.get("sampleId")
        if sid:
            self.state["sample"] = {
                "sampleId": sid,
                "cropSpecies": pred_dict.get("cropSpecies", "Tomato"),
                "imageUrl": f"/v1/samples/{sid}/image",
                "width": (pred_dict.get("imageQuality") or {}).get("width"),
                "height": (pred_dict.get("imageQuality") or {}).get("height"),
            }
        self.state["stage"] = "DISEASE_DETECTION"
        self.state["rover"]["target"] = pred_dict.get("plantId", self.state["rover"]["target"])
        self._refresh_kanmani_report()

    async def handle_client_message(self, ws: WebSocket, msg: dict[str, Any]) -> None:
        msg_type = str(msg.get("type") or "")

        if msg_type == "ping":
            await ws.send_json({"type": "pong", "ts": datetime.now(timezone.utc).isoformat()})
            return

        if msg_type == "set_config":
            lang = msg.get("lang")
            voice = msg.get("voice")
            if lang in ("en", "kn", "both"):
                self.state["lang"] = lang
            if voice in ("FEMALE", "MALE"):
                self.state["voice"] = voice
            self._refresh_kanmani_report()
            await self.broadcast()
            return

        if msg_type == "sync_telemetry":
            data = msg.get("data") or {}
            if not self.state["gazeboConnected"]:
                self.state["telemetrySource"] = "browser-sim"
            phase = str(data.get("phase") or "idle")
            stage_override = data.get("stage")
            if stage_override in PIPELINE_TO_KANMANI_STAGE:
                self.state["stage"] = str(stage_override)
            else:
                self.state["stage"] = PHASE_TO_PIPELINE_STAGE.get(phase, "IDLE")

            rover = self.state["rover"]
            for key in ("x", "y", "z", "yaw", "distance"):
                if key in data and isinstance(data[key], (int, float)):
                    rover[key] = float(data[key])
            rover["phase"] = phase
            if isinstance(data.get("target"), str):
                rover["target"] = data["target"]
            if "moistureIndexSimulated" in data:
                m = data["moistureIndexSimulated"]
                rover["moistureIndexSimulated"] = float(m) if isinstance(m, (int, float)) else None
            if isinstance(data.get("batchPct"), (int, float)):
                self.state["batchPct"] = float(data["batchPct"])
            if isinstance(data.get("dosePct"), (int, float)):
                self.state["dosePct"] = float(data["dosePct"])
            if isinstance(data.get("confirmationGranted"), bool):
                self.state["confirmationGranted"] = data["confirmationGranted"]
            if isinstance(data.get("events"), list):
                self.state["events"] = data["events"][-12:]
            self._refresh_kanmani_report()
            await self.broadcast()
            return

        if msg_type == "run_sample":
            sample_id = str(msg.get("sampleId") or "")
            plant_id = str(msg.get("plantId") or self.state["rover"]["target"] or "T-01")
            if not sample_id:
                await ws.send_json({"type": "error", "detail": "sampleId is required."})
                return
            try:
                raw_bytes = self.engine.get_sample_image_bytes(sample_id)
                pred = await asyncio.to_thread(
                    self.engine.predict_image,
                    raw_bytes,
                    request_id=f"ws-{uuid.uuid4().hex[:10]}",
                    observation_id=f"ws-obs-{sample_id}",
                    plant_id=plant_id,
                    sample_id=sample_id,
                    lang=self.state["lang"],
                    voice=self.state["voice"],
                )
                self.apply_prediction(pred.model_dump())
                await self.broadcast()
            except Exception as exc:
                await ws.send_json({"type": "error", "detail": str(exc)})
            return

        if msg_type == "confirm_treatment":
            self.state["confirmationGranted"] = True
            if self.state["stage"] == "RETURN_TO_CAMP":
                self.state["stage"] = "MEDICINE_PREP"
            self._refresh_kanmani_report()
            await self.broadcast()
            return

        if msg_type == "withhold_treatment":
            self.state["confirmationGranted"] = False
            self.state["stage"] = "MISSION_COMPLETE"
            self._refresh_kanmani_report()
            await self.broadcast()
            return

        if msg_type == "gazebo_command":
            cmd = str(msg.get("command") or "")
            if cmd not in ("inspect", "start", "return-camp", "stop"):
                await ws.send_json({"type": "error", "detail": "Gazebo command must be 'inspect', 'start', 'return-camp', or 'stop'."})
                return
            try:
                async with httpx.AsyncClient(timeout=2.5) as client:
                    res = await client.post(f"{self.gazebo_url}/{cmd}")
                    await ws.send_json({"type": "gazebo_ack", "command": cmd, "status": res.status_code, "body": res.text})
            except Exception as exc:
                await ws.send_json({"type": "error", "detail": f"Gazebo controller unreachable: {exc}"})
            return

        await ws.send_json({"type": "error", "detail": f"Unsupported message type: {msg_type}"})

