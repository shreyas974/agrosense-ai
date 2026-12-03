"""Automated tests for JWT Auth (/api/auth/*), Kanmani QML Advisor (/api/kanmani/chat),
training curves (/v1/training-metrics), and frontend compatibility endpoints.
"""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.auth import DEMO_EMAIL, DEMO_PASSWORD, AuthManager
from app.main import create_app
from app.predictor import PlantVillageInferenceEngine

REPO_ROOT = Path(__file__).resolve().parents[3]


def test_jwt_register_login_and_me_flow(tmp_path: Path) -> None:
    auth = AuthManager(db_path=tmp_path / "test_users.db")
    app = create_app(engine=PlantVillageInferenceEngine(repo_root=REPO_ROOT), auth_manager=auth)
    client = TestClient(app)

    # Demo account login works immediately
    demo_res = client.post("/api/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert demo_res.status_code == 200
    demo_tok = demo_res.json()["token"]

    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {demo_tok}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == DEMO_EMAIL

    # Register new user
    reg = client.post(
        "/api/auth/register",
        json={"name": "Dr. Asha", "email": "asha@farm.org", "password": "securepassword", "role": "Agronomist"},
    )
    assert reg.status_code == 200
    tok = reg.json()["token"]
    assert reg.json()["user"]["name"] == "Dr. Asha"

    # Duplicate registration rejected
    dup = client.post(
        "/api/auth/register",
        json={"name": "Dr. Asha", "email": "asha@farm.org", "password": "securepassword"},
    )
    assert dup.status_code == 409

    # Invalid password rejected
    bad = client.post("/api/auth/login", json={"email": "asha@farm.org", "password": "wrong"})
    assert bad.status_code == 401

    # Missing or tampered token rejected
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok}tamper"}).status_code == 401


def test_kanmani_chat_locked_single_language_and_qml_grounding(tmp_path: Path) -> None:
    auth = AuthManager(db_path=tmp_path / "test_users2.db")
    app = create_app(engine=PlantVillageInferenceEngine(repo_root=REPO_ROOT), auth_manager=auth)
    client = TestClient(app)

    # English locked QML question
    r_en = client.post(
        "/api/kanmani/chat",
        json={"message": "How did the quantum model diagnose my tomato crop?", "lang": "en", "voice": "FEMALE"},
    )
    assert r_en.status_code == 200
    en_data = r_en.json()
    assert en_data["lang"] == "en"
    assert en_data["qmlContextUsed"] is True
    assert "ResNet18" in en_data["reply"]
    assert "ಕನ್ನಡ" not in en_data["reply"]

    # Kannada locked farming question (soil health)
    r_kn = client.post(
        "/api/kanmani/chat",
        json={"message": "ಟೊಮೆಟೊ ಬೆಳೆಗೆ ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಹೇಗೆ ಕಾಪಾಡಬೇಕು?", "lang": "kn", "voice": "MALE"},
    )
    assert r_kn.status_code == 200
    kn_data = r_kn.json()
    assert kn_data["lang"] == "kn"
    assert kn_data["voice"] == "MALE"
    assert "ಮಣ್ಣು" in kn_data["reply"] or "ಮಣ್ಣಿನ" in kn_data["reply"]

    # Laxmi /api/assistant/query compatibility
    r_compat = client.post(
        "/api/assistant/query",
        json={"transcript": "How should I irrigate tomatoes?", "language": "en", "voice": "FEMALE"},
    )
    assert r_compat.status_code == 200
    assert "drip" in r_compat.json()["reply"].lower()

