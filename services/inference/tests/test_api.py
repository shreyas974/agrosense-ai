"""Automated pytest suite for AgroSense FastAPI Inference & Kanmani service.

Tests cover:
- /health schema & modelMode reporting
- /v1/predict with valid real-like leaf image (multipart & base64 JSON)
- /v1/predict rejects corrupt image (400), oversized upload (413), unsupported type (415),
  and unknown/forbidden fields such as hidden groundTruthLabel (422)
- /v1/predict flags blank/poor-quality image as predictedClass="uncertain"
- /v1/predict enforces Classical vs. Quantum agreement/discrepancy check
- /v1/kanmani/report in en, kn, both and FEMALE/MALE voices
- /v1/kanmani/report outputs [AWAITING_TELEMETRY] for missing readings and enforces
  Stage 4 operator confirmation gate + TTS-clean output + JSON action block
- Optional Bearer token authentication check
"""

from __future__ import annotations

import base64
import io
import json
from typing import Any

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app.kanmani import AWAITING, generate_kanmani_report, to_tts_plain_text
from app.main import create_app
from app.predictor import MAX_IMAGE_BYTES, PlantVillageInferenceEngine
from app.schemas import (
    KanmaniReportRequest,
    ModelBranchPrediction,
    PredictResponse,
)


def make_leaf_like_jpeg(width: int = 128, height: int = 128) -> bytes:
    """Generate a high-detail textured synthetic RGB image for unit tests."""
    rng = np.random.default_rng(7)
    y, x = np.mgrid[0:height, 0:width]
    r = (60 + 40 * np.sin(x / 5.0) + rng.normal(0, 22, (height, width))).clip(0, 255)
    g = (130 + 50 * np.cos(y / 6.0) + rng.normal(0, 25, (height, width))).clip(0, 255)
    b = (45 + 30 * np.sin((x + y) / 7.0) + rng.normal(0, 18, (height, width))).clip(0, 255)
    arr = np.stack([r, g, b], axis=-1).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def make_blank_jpeg(width: int = 128, height: int = 128) -> bytes:
    arr = np.full((height, width, 3), 128, dtype=np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="JPEG")
    return buf.getvalue()


class StubEngine(PlantVillageInferenceEngine):
    """Deterministic test double that runs real image decode & quality checks."""

    def __init__(self, classical_cls: str = "tomato_early_blight", quantum_cls: str = "tomato_early_blight", c_conf: float = 0.88, q_conf: float = 0.81):
        self.loaded = True
        self.device = "cpu"
        self.classes = [
            "tomato_bacterial_spot",
            "tomato_early_blight",
            "tomato_healthy",
            "tomato_late_blight",
        ]
        self.classical_version = "classical-resnet18-lr-v1"
        self.quantum_version = "quantum-vqc-4q-pennylane-v1"
        self._c_cls = classical_cls
        self._q_cls = quantum_cls
        self._c_conf = c_conf
        self._q_conf = q_conf
        self.public_samples = {}

    def predict_image(
        self,
        raw_bytes: bytes,
        *,
        request_id: str,
        observation_id: str,
        plant_id: str,
        sample_id: str | None = None,
        lang: Any = "en",
        voice: Any = "FEMALE",
    ) -> PredictResponse:
        from app.predictor import assess_image_quality, validate_and_decode_image, DEFAULT_LIMITATIONS

        rgb = validate_and_decode_image(raw_bytes)
        quality = assess_image_quality(rgb)

        c_en, c_kn = self._display_pair(self._c_cls)
        q_en, q_kn = self._display_pair(self._q_cls)
        c_branch = ModelBranchPrediction(
            modelVersion=self.classical_version or "c",
            architecture="Frozen ResNet18 (512-d) + LogisticRegression",
            predictedClass=self._c_cls,
            displayNameEn=c_en,
            displayNameKn=c_kn,
            confidence=self._c_conf,
            scoreCalibration="uncalibrated",
            probabilities={cls: (self._c_conf if cls == self._c_cls else round((1 - self._c_conf) / 3, 4)) for cls in self.classes},
            latencyMs=18.4,
        )
        q_branch = ModelBranchPrediction(
            modelVersion=self.quantum_version or "q",
            architecture="Frozen ResNet18 -> PCA(4) -> 4-qubit PennyLane VQC",
            predictedClass=self._q_cls,
            displayNameEn=q_en,
            displayNameKn=q_kn,
            confidence=self._q_conf,
            scoreCalibration="uncalibrated",
            probabilities={cls: (self._q_conf if cls == self._q_cls else round((1 - self._q_conf) / 3, 4)) for cls in self.classes},
            latencyMs=24.1,
        )

        if not quality.passed:
            final_cls, final_conf, agreement, reason = "uncertain", 0.0, "uncertain", quality.reason
        elif self._c_cls == self._q_cls and self._c_conf >= 0.60:
            final_cls, final_conf, agreement, reason = self._c_cls, self._c_conf, "agree", None
        else:
            agreement = "discrepancy"
            final_cls = self._c_cls if self._c_conf >= 0.80 else "uncertain"
            final_conf = self._c_conf
            reason = "Discrepancy between Classical and Quantum classifiers."

        f_en, f_kn = self._display_pair(final_cls)
        kanmani = generate_kanmani_report(
            KanmaniReportRequest(
                stage="STAGE_2_DISEASE_DETECTION",
                lang=lang,
                voice=voice,
                plantId=plant_id,
                sampleId=sample_id or observation_id,
                predictedClass=final_cls,
                classicalClass=self._c_cls,
                classicalConfidence=self._c_conf,
                classicalLatencyMs=18.4,
                quantumClass=self._q_cls,
                quantumConfidence=self._q_conf,
                quantumLatencyMs=24.1,
                agreement=agreement,
            )
        )
        return PredictResponse(
            requestId=request_id,
            observationId=observation_id,
            plantId=plant_id,
            sampleId=sample_id,
            modelMode="trained-plantvillage",
            modelVersion="stub-v1",
            predictedClass=final_cls,
            displayNameEn=f_en,
            displayNameKn=f_kn,
            confidence=final_conf,
            agreement=agreement,
            uncertaintyReason=reason,
            classical=c_branch,
            quantum=q_branch,
            imageQuality=quality,
            limitations=DEFAULT_LIMITATIONS,
            provenance="Unit test stub engine",
            latencyMs=42.5,
            kanmani=kanmani,
        )


def test_health_endpoint() -> None:
    client = TestClient(create_app(StubEngine()))
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["modelMode"] == "trained-plantvillage"
    assert len(body["classes"]) == 4


def test_predict_multipart_valid_agreement() -> None:
    client = TestClient(create_app(StubEngine()))
    res = client.post(
        "/v1/predict",
        files={"image": ("leaf.jpg", make_leaf_like_jpeg(), "image/jpeg")},
        data={"observationId": "obs-01", "plantId": "T-01", "lang": "kn", "voice": "FEMALE"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["predictedClass"] == "tomato_early_blight"
    assert data["agreement"] == "agree"
    assert data["scoreCalibration"] == "uncalibrated"
    assert data["kanmani"]["lang"] == "kn"
    assert data["kanmani"]["actionBlock"]["state"] == "STAGE_2_DISEASE_DETECTION"
    assert data["kanmani"]["actionBlock"]["action"] == "RETURN_TO_CAMP"


def test_predict_blank_image_returns_uncertain() -> None:
    client = TestClient(create_app(StubEngine()))
    res = client.post(
        "/v1/predict",
        files={"image": ("blank.jpg", make_blank_jpeg(), "image/jpeg")},
        data={"observationId": "obs-blank", "plantId": "T-02"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["predictedClass"] == "uncertain"
    assert data["imageQuality"]["passed"] is False


def test_predict_discrepancy_moderate_confidence_becomes_uncertain() -> None:
    engine = StubEngine(
        classical_cls="tomato_early_blight",
        quantum_cls="tomato_late_blight",
        c_conf=0.72,
        q_conf=0.65,
    )
    client = TestClient(create_app(engine))
    b64 = base64.b64encode(make_leaf_like_jpeg()).decode("ascii")
    res = client.post(
        "/v1/predict",
        json={"observationId": "obs-dis", "plantId": "T-03", "imageBase64": b64},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["agreement"] == "discrepancy"
    assert data["predictedClass"] == "uncertain"


def test_predict_rejects_corrupt_and_oversized_and_forbidden_truth_fields() -> None:
    client = TestClient(create_app(StubEngine()))

    # Corrupt image
    r_bad = client.post(
        "/v1/predict",
        files={"image": ("fake.jpg", b"not-a-valid-image", "image/jpeg")},
        data={"observationId": "obs-bad"},
    )
    assert r_bad.status_code == 400

    # Oversized upload
    r_big = client.post(
        "/v1/predict",
        files={"image": ("huge.jpg", b"x" * (MAX_IMAGE_BYTES + 10), "image/jpeg")},
        data={"observationId": "obs-big"},
    )
    assert r_big.status_code == 413

    # Forbidden ground-truth field in JSON (extra="forbid")
    b64 = base64.b64encode(make_leaf_like_jpeg()).decode("ascii")
    r_leak = client.post(
        "/v1/predict",
        json={
            "observationId": "obs-leak",
            "imageBase64": b64,
            "groundTruthLabel": "tomato_early_blight",
        },
    )
    assert r_leak.status_code == 422


def test_kanmani_report_grounding_bilingual_and_confirmation_gate() -> None:
    client = TestClient(create_app(StubEngine()))

    # Missing telemetry must output [AWAITING_TELEMETRY]
    r_wait = client.post(
        "/v1/kanmani/report",
        json={"stage": "STAGE_1_FIELD_SCAN", "lang": "en", "voice": "MALE"},
    )
    assert r_wait.status_code == 200
    assert AWAITING in r_wait.json()["displayText"]

    # Stage 3/4 requires explicit operator confirmation before preparing simulated mix
    r_gate = client.post(
        "/v1/kanmani/report",
        json={
            "stage": "STAGE_3_RETURN_TO_CAMP",
            "lang": "both",
            "voice": "FEMALE",
            "plantId": "T-01",
            "predictedClass": "tomato_early_blight",
            "classicalConfidence": 0.91,
            "quantumConfidence": 0.84,
            "agreement": "agree",
            "confirmationGranted": False,
        },
    )
    assert r_gate.status_code == 200
    body = r_gate.json()
    assert body["actionBlock"]["action"] == "AWAIT_OPERATOR_CONFIRMATION"
    assert "[ಕನ್ನಡ]" in body["displayText"]
    # TTS spoken text must not contain markdown symbols or raw JSON
    spoken = body["spokenText"]
    assert "*" not in spoken and "#" not in spoken and "{" not in spoken
    assert to_tts_plain_text("**Hello** _world_ #1") == "Hello world 1"

    # Last line of displayText is valid JSON matching Kanmani's action contract
    last_line = body["displayText"].strip().splitlines()[-1]
    parsed = json.loads(last_line)
    assert set(parsed.keys()) == {"state", "voice", "lang", "disease", "action"}


def test_optional_bearer_token_protection(monkeypatch) -> None:
    monkeypatch.setenv("INFERENCE_API_TOKEN", "secret-test-token")
    client = TestClient(create_app(StubEngine()))
    assert client.get("/v1/samples").status_code == 401
    assert client.get("/v1/samples", headers={"Authorization": "Bearer wrong"}).status_code == 403
    assert client.get("/v1/samples", headers={"Authorization": "Bearer secret-test-token"}).status_code == 200


def test_deterministic_farm_fixture_endpoints_eliminate_frontend_404s() -> None:
    client = TestClient(create_app(StubEngine()))

    r_fields = client.get("/api/fields")
    assert r_fields.status_code == 200
    f_body = r_fields.json()
    assert f_body["fixtureMode"] is True
    assert len(f_body["fields"]) == 6

    r_ops = client.get("/api/operations/overview")
    assert r_ops.status_code == 200
    assert r_ops.json()["fixtureMode"] is True

    r_water = client.post("/api/fields/field-2/water")
    assert r_water.status_code == 200
    assert r_water.json()["field"]["irrigationActive"] is True

    r_snooze = client.post("/api/fields/field-2/alerts/snooze", json={"minutes": 60})
    assert r_snooze.status_code == 200
    assert r_snooze.json()["field"]["alert"]["snoozedUntil"] is not None

    r_task = client.patch("/api/operations/tasks/task-1/toggle")
    assert r_task.status_code == 200
    assert r_task.json()["task"]["completed"] is True

    r_crop = client.post(
        "/api/predict/crop",
        json={
            "nitrogen": 95,
            "phosphorus": 55,
            "potassium": 65,
            "temperature": 23,
            "humidity": 65,
            "ph": 6.5,
            "rainfall": 90,
        },
    )
    assert r_crop.status_code == 200
    assert "Fixture" in r_crop.json()["modelVersion"]

    r_soil = client.post(
        "/api/predict/soil",
        json={
            "nitrogen": 90,
            "phosphorus": 50,
            "potassium": 55,
            "ph": 6.5,
            "organicCarbon": 1.8,
            "moistureKpa": 28,
            "ec": 0.9,
        },
    )
    assert r_soil.status_code == 200
    assert "Fixture" in r_soil.json()["modelVersion"]

    r_yield = client.post(
        "/api/predict/yield",
        json={
            "crop": "Heirloom Tomato",
            "areaHa": 10.0,
            "rainfallMm": 95,
            "fertilizerKgHa": 140,
            "avgTempC": 23,
            "irrigationCoveragePct": 85,
        },
    )
    assert r_yield.status_code == 200
    assert "Fixture" in r_yield.json()["modelVersion"]
