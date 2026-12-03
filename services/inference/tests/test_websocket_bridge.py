"""Automated pytest coverage for the unified /ws/kanmani WebSocket bridge,
REST controls, held-out benchmark metrics, and bilingual TTS audio endpoint.
"""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from app.predictor import PlantVillageInferenceEngine
from app.tts import BilingualTTSEngine, TTSUnavailableError

REPO_ROOT = Path(__file__).resolve().parents[3]


class FakeTTSEngine(BilingualTTSEngine):
    def __init__(self, fail: bool = False) -> None:
        super().__init__()
        self.fail = fail

    async def synthesize_mp3(
        self,
        text: str,
        *,
        lang: str = "en",
        voice: str = "FEMALE",
        timeout_s: float = 8.0,
    ) -> tuple[bytes, str, str]:
        if self.fail:
            raise TTSUnavailableError("Simulated offline TTS")
        voice_id, eff_lang = self.voice_id_for(lang, voice)
        return b"ID3fake-mp3-audio-payload", voice_id, eff_lang


def test_websocket_kanmani_state_config_telemetry_and_confirmation() -> None:
    engine = PlantVillageInferenceEngine(repo_root=REPO_ROOT)
    app = create_app(engine=engine, tts_engine=FakeTTSEngine())
    client = TestClient(app)

    with client.websocket_connect("/ws/kanmani") as ws:
        initial = ws.receive_json()
        assert initial["type"] == "state"
        assert initial["data"]["stage"] == "IDLE"
        assert len(initial["data"]["timeline"]) == 5

        # Switch to Kannada Male persona over WebSocket
        ws.send_json({"type": "set_config", "lang": "kn", "voice": "MALE"})
        updated = ws.receive_json()
        assert updated["data"]["lang"] == "kn"
        assert updated["data"]["voice"] == "MALE"
        assert updated["data"]["kanmani"]["actionBlock"]["lang"] == "kn"
        assert updated["data"]["kanmani"]["actionBlock"]["voice"] == "MALE"

        # Push browser rover telemetry for Stage 1 & Stage 3
        ws.send_json(
            {
                "type": "sync_telemetry",
                "data": {
                    "phase": "scanning",
                    "x": -3.0,
                    "z": -6.0,
                    "target": "T-01",
                    "moistureIndexSimulated": 0.34,
                },
            }
        )
        scan_msg = ws.receive_json()
        assert scan_msg["data"]["stage"] == "FIELD_SCAN"
        assert scan_msg["data"]["telemetrySource"] == "browser-sim"
        assert scan_msg["data"]["timeline"][0]["status"] == "active"

        # Confirm Stage 4 transition
        ws.send_json({"type": "sync_telemetry", "data": {"phase": "awaiting_confirmation"}})
        _ = ws.receive_json()
        ws.send_json({"type": "confirm_treatment"})
        conf_msg = ws.receive_json()
        assert conf_msg["data"]["confirmationGranted"] is True
        assert conf_msg["data"]["stage"] == "MEDICINE_PREP"

        # Ping/pong heartbeat
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"


def test_websocket_telemetry_alias_and_rest_metrics_and_audio() -> None:
    engine = PlantVillageInferenceEngine(repo_root=REPO_ROOT)
    app = create_app(engine=engine, tts_engine=FakeTTSEngine())
    client = TestClient(app)

    with client.websocket_connect("/ws/telemetry") as ws:
        first = ws.receive_json()
        assert first["type"] == "state"

    # Benchmark metrics from real PlantVillage evaluation_report.json
    m_res = client.get("/v1/metrics")
    assert m_res.status_code == 200
    m = m_res.json()
    assert m["models"]["classicalFullCnn"]["test"]["testSamples"] == 84
    assert m["models"]["quantumVqc4Qubit"]["test"]["testSamples"] == 84

    # Voice config REST endpoint
    vc = client.post("/api/voice/config", json={"lang": "kn", "voice": "FEMALE"})
    assert vc.status_code == 200
    assert vc.json()["lang"] == "kn"
    assert vc.json()["voice"] == "FEMALE"

    # Bilingual TTS audio endpoint (Kannada Female -> kn-IN-SapnaNeural)
    aud_kn = client.post(
        "/api/speak",
        json={"text": "ಕಣ್ಮಣಿ ಕ್ಯಾಂಪ್ ವರದಿ ಸಿದ್ಧವಾಗಿದೆ", "lang": "kn", "voice": "FEMALE"},
    )
    assert aud_kn.status_code == 200
    assert aud_kn.headers["content-type"] == "audio/mpeg"
    assert aud_kn.headers["x-kanmani-voice"] == "kn-IN-SapnaNeural"

    # English Male -> en-IN-PrabhatNeural
    aud_en = client.post(
        "/v1/kanmani/audio",
        json={"text": "Stage 1 Field Scan active.", "lang": "en", "voice": "MALE"},
    )
    assert aud_en.status_code == 200
    assert aud_en.headers["x-kanmani-voice"] == "en-IN-PrabhatNeural"

    # Offline TTS returns clean 503 for Web Speech API fallback
    offline_client = TestClient(create_app(engine=engine, tts_engine=FakeTTSEngine(fail=True)))
    aud_fail = offline_client.post(
        "/api/speak",
        json={"text": "Offline test", "lang": "en", "voice": "FEMALE"},
    )
    assert aud_fail.status_code == 503
