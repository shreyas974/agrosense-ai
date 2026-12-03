"""End-to-end integration tests against the real trained PlantVillage checkpoints.

Skips cleanly if local gitignored checkpoints/ or datasets/ are absent (e.g. fresh clone),
and exercises the genuine ResNet18 + 4-qubit PennyLane VQC pipeline when trained artifacts exist.
"""

from __future__ import annotations

import io
import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import create_app
from app.predictor import PlantVillageInferenceEngine

REPO_ROOT = Path(__file__).resolve().parents[3]
HAS_TRAINED = (
    (REPO_ROOT / "checkpoints" / "classical_resnet18_head.joblib").exists()
    and (REPO_ROOT / "checkpoints" / "quantum_vqc.pt").exists()
    and (REPO_ROOT / "datasets" / "plantvillage_tomato" / "test_catalog_public.json").exists()
)


@pytest.mark.skipif(not HAS_TRAINED, reason="Local PlantVillage checkpoints not yet trained")
def test_real_trained_health_and_unlabeled_catalog() -> None:
    engine = PlantVillageInferenceEngine(repo_root=REPO_ROOT)
    client = TestClient(create_app(engine))

    h = client.get("/health")
    assert h.status_code == 200
    hb = h.json()
    assert hb["status"] == "ok"
    assert hb["modelMode"] == "trained-plantvillage"
    assert hb["classicalModelVersion"] == "classical-resnet18-lr-v1"
    assert hb["quantumModelVersion"] == "quantum-vqc-4q-pennylane-v1"
    assert len(hb["classes"]) == 4
    assert hb["testCatalogCount"] > 0

    samples_res = client.get("/v1/samples")
    assert samples_res.status_code == 200
    samples = samples_res.json()["samples"]
    assert len(samples) == hb["testCatalogCount"]
    # Verify NO ground-truth label leaks through the public sample catalog.
    for item in samples:
        assert "label" not in item
        assert "groundTruth" not in item


@pytest.mark.skipif(not HAS_TRAINED, reason="Local PlantVillage checkpoints not yet trained")
def test_real_trained_predict_on_plantvillage_sample_and_upload() -> None:
    engine = PlantVillageInferenceEngine(repo_root=REPO_ROOT)
    client = TestClient(create_app(engine))

    sample_id = client.get("/v1/samples").json()["samples"][0]["sampleId"]

    # 1. JSON prediction by held-out PlantVillage sampleId
    r_json = client.post(
        "/v1/predict",
        json={
            "schemaVersion": "1.0",
            "observationId": "live-obs-001",
            "plantId": "T-01",
            "sampleId": sample_id,
            "lang": "both",
            "voice": "FEMALE",
        },
    )
    assert r_json.status_code == 200
    data = r_json.json()
    assert data["modelMode"] == "trained-plantvillage"
    assert data["imageQuality"]["passed"] is True
    assert data["classical"]["latencyMs"] > 0
    assert data["quantum"]["latencyMs"] > 0
    assert data["latencyMs"] > 0
    assert data["agreement"] in ("agree", "discrepancy", "uncertain")
    assert "[ಕನ್ನಡ]" in data["kanmani"]["displayText"]
    last_line = data["kanmani"]["displayText"].strip().splitlines()[-1]
    assert set(json.loads(last_line).keys()) == {"state", "voice", "lang", "disease", "action"}

    # 2. Multipart image upload of the exact same JPEG must produce matching classes
    img_bytes = client.get(f"/v1/samples/{sample_id}/image").content
    r_up = client.post(
        "/v1/predict",
        files={"image": (f"{sample_id}.jpg", img_bytes, "image/jpeg")},
        data={"observationId": "live-obs-002", "plantId": "T-01", "lang": "en", "voice": "MALE"},
    )
    assert r_up.status_code == 200
    up_data = r_up.json()
    assert up_data["classical"]["predictedClass"] == data["classical"]["predictedClass"]
    assert up_data["quantum"]["predictedClass"] == data["quantum"]["predictedClass"]

    # 3. Blank image must return uncertain even on real trained models
    buf = io.BytesIO()
    Image.fromarray(np.full((128, 128, 3), 120, dtype=np.uint8), mode="RGB").save(buf, format="JPEG")
    r_blank = client.post(
        "/v1/predict",
        files={"image": ("blank.jpg", buf.getvalue(), "image/jpeg")},
        data={"observationId": "live-blank"},
    )
    assert r_blank.status_code == 200
    assert r_blank.json()["predictedClass"] == "uncertain"

