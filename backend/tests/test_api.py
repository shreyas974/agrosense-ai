"""Comprehensive tests for SmartFarm AI Firebase + Vercel-ready FastAPI backend."""

from datetime import datetime, timedelta, timezone
import io
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

SMARTFARM_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = SMARTFARM_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

os.environ["DATABASE_PATH"] = str(BACKEND_DIR / "test_smartfarm.db")
os.environ["ROBOT_STEP_INTERVAL_SEC"] = "0.5"
os.environ["STORAGE_BACKEND"] = "sqlite"
os.environ["AUTH_REQUIRED"] = "true"

from app.auth import firebase_auth  # noqa: E402
from app.database.firestore_store import FirestoreStore  # noqa: E402
from app.main import app  # noqa: E402
from app.models.db_models import init_datastore  # noqa: E402
from app.robot.state_machine import AutonomousRobotController, robot_controller  # noqa: E402
from app.services import storage_service  # noqa: E402


# ---------------------------------------------------------------------------
# Helpers & In-Memory Fakes for Firestore / Firebase Storage / Auth
# ---------------------------------------------------------------------------

def _make_leaf_image_bytes(mode: str = "healthy") -> bytes:
    img = Image.new("RGB", (224, 224), color=(38, 138, 42))
    draw = ImageDraw.Draw(img)
    if mode == "healthy":
        draw.ellipse((40, 40, 184, 184), fill=(34, 152, 46))
    elif mode == "blight":
        img = Image.new("RGB", (224, 224), color=(70, 95, 45))
        draw = ImageDraw.Draw(img)
        for x in range(25, 200, 35):
            for y in range(25, 200, 35):
                draw.ellipse((x, y, x + 22, y + 22), fill=(32, 24, 18))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class _FakeSnap:
    def __init__(self, doc_id: str, data: Dict[str, Any] | None):
        self.id = doc_id
        self._data = dict(data) if data is not None else None

    @property
    def exists(self) -> bool:
        return self._data is not None

    def to_dict(self) -> Dict[str, Any] | None:
        return dict(self._data) if self._data is not None else None


class _FakeQuery:
    def __init__(self, store: Dict[str, Dict[str, Any]], filters=None, order_field=None, desc=False, limit_n=None):
        self._store = store
        self._filters = filters or []
        self._order_field = order_field
        self._desc = desc
        self._limit_n = limit_n

    def where(self, field: str, op: str, value: Any):
        return _FakeQuery(
            self._store,
            self._filters + [(field, op, value)],
            self._order_field,
            self._desc,
            self._limit_n,
        )

    def order_by(self, field: str, direction: Any = None):
        desc = str(direction).upper() == "DESCENDING"
        return _FakeQuery(self._store, self._filters, field, desc, self._limit_n)

    def limit(self, n: int):
        return _FakeQuery(self._store, self._filters, self._order_field, self._desc, n)

    def stream(self):
        items = []
        for doc_id, data in self._store.items():
            ok = True
            for field, op, val in self._filters:
                if op == "==" and data.get(field) != val:
                    ok = False
                    break
            if ok:
                items.append(_FakeSnap(doc_id, data))
        if self._order_field:
            items.sort(
                key=lambda s: s.to_dict().get(self._order_field, ""),
                reverse=self._desc,
            )
        if self._limit_n is not None:
            items = items[: self._limit_n]
        return items


class _FakeDocRef:
    def __init__(self, store: Dict[str, Dict[str, Any]], doc_id: str):
        self._store = store
        self.id = doc_id

    def get(self):
        return _FakeSnap(self.id, self._store.get(self.id))

    def set(self, data: Dict[str, Any], merge: bool = False):
        if merge and self.id in self._store:
            merged = dict(self._store[self.id])
            merged.update(data)
            self._store[self.id] = merged
        else:
            self._store[self.id] = dict(data)


class _FakeCollection:
    def __init__(self, store: Dict[str, Dict[str, Any]], counter: List[int]):
        self._store = store
        self._counter = counter

    def document(self, doc_id: str | None = None):
        if doc_id is None:
            self._counter[0] += 1
            doc_id = f"auto_{self._counter[0]}"
        return _FakeDocRef(self._store, doc_id)

    def where(self, field: str, op: str, value: Any):
        return _FakeQuery(self._store).where(field, op, value)

    def order_by(self, field: str, direction: Any = None):
        return _FakeQuery(self._store).order_by(field, direction=direction)

    def limit(self, n: int):
        return _FakeQuery(self._store).limit(n)

    def stream(self):
        return _FakeQuery(self._store).stream()


class FakeFirestoreClient:
    def __init__(self):
        self._cols: Dict[str, Dict[str, Dict[str, Any]]] = {}
        self._counter = [0]

    def collection(self, name: str):
        return _FakeCollection(self._cols.setdefault(name, {}), self._counter)


class _FakeBlob:
    def __init__(self, bucket_name: str, path: str, uploads: Dict[str, Any]):
        self.bucket_name = bucket_name
        self.path = path
        self.uploads = uploads
        self.metadata = {}

    def upload_from_string(self, data: bytes, content_type: str = "image/png"):
        self.uploads[self.path] = {
            "size": len(data),
            "content_type": content_type,
            "metadata": dict(self.metadata),
        }

    def generate_signed_url(self, **_kwargs):
        return f"https://storage.googleapis.com/{self.bucket_name}/{self.path}?sig=test"


class FakeStorageBucket:
    def __init__(self, name: str = "smartfarm-test.appspot.com"):
        self.name = name
        self.uploads: Dict[str, Any] = {}

    def blob(self, path: str):
        return _FakeBlob(self.name, path, self.uploads)

    def exists(self) -> bool:
        return True


def setup_module(_module):
    test_db = BACKEND_DIR / "test_smartfarm.db"
    if test_db.exists():
        test_db.unlink()
    init_datastore()
    robot_controller.execute_command("reset")


def teardown_module(_module):
    app.dependency_overrides.clear()
    robot_controller.execute_command("reset")
    test_db = BACKEND_DIR / "test_smartfarm.db"
    if test_db.exists():
        test_db.unlink()


client = TestClient(app)


def _use_mock_firebase_token(monkeypatch, uid: str, role: str, email: str = "u@farm.test"):
    monkeypatch.setattr(firebase_auth, "AUTH_REQUIRED", True)
    monkeypatch.setattr(firebase_auth, "is_firebase_configured", lambda: True)

    def _fake_verify(token: str):
        if token == "invalid-token":
            raise ValueError("Invalid token")
        return {
            "uid": uid,
            "email": email,
            "name": f"User {uid}",
            "role": role,
            "email_verified": True,
        }

    monkeypatch.setattr(firebase_auth, "verify_firebase_id_token", _fake_verify)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

def test_health_endpoint_public():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database_status"] == "connected"
    assert "firebase" in data
    assert set(data["available_models"]) == {"classical", "quantum", "hybrid"}


def test_firebase_auth_verification(monkeypatch):
    _use_mock_firebase_token(monkeypatch, uid="farmer_1", role="farmer")

    # Missing Bearer token -> 401
    missing = client.get("/api/auth/me")
    assert missing.status_code == 401

    # Invalid token -> 401
    invalid = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid-token"},
    )
    assert invalid.status_code == 401

    # Valid token -> 200 with decoded Firebase claims
    valid = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer valid-firebase-jwt"},
    )
    assert valid.status_code == 200
    assert valid.json()["uid"] == "farmer_1"
    assert valid.json()["role"] == "farmer"


def test_rbac_authorization_and_scoped_history(monkeypatch):
    # Farmer can detect and view own history, but cannot command robot or update settings
    _use_mock_firebase_token(monkeypatch, uid="farmer_1", role="farmer")
    headers = {"Authorization": "Bearer valid-jwt"}

    res_det = client.post(
        "/api/detect",
        headers=headers,
        files={"file": ("leaf.png", _make_leaf_image_bytes("healthy"), "image/png")},
        data={"model_type": "classical", "field_zone": "Field Zone A"},
    )
    assert res_det.status_code == 200
    assert res_det.json()["user_id"] == "farmer_1"

    forbidden_start = client.post(
        "/api/robot/start",
        headers=headers,
        json={"crop_name": "Tomato", "disease_name": "Early Blight"},
    )
    assert forbidden_start.status_code == 403

    forbidden_settings = client.post(
        "/api/settings",
        headers=headers,
        json={"active_ai_model": "quantum"},
    )
    assert forbidden_settings.status_code == 403

    # Second farmer should not see farmer_1's detections in /api/history
    _use_mock_firebase_token(monkeypatch, uid="farmer_2", role="farmer")
    hist_f2 = client.get("/api/history", headers=headers)
    assert hist_f2.status_code == 200
    assert all(d["user_id"] == "farmer_2" for d in hist_f2.json()["detections"])

    # Agronomist can start robot task, but cannot send authorize_treatment
    _use_mock_firebase_token(monkeypatch, uid="agro_1", role="agronomist")
    robot_controller.execute_command("reset", actor_uid="test_setup")
    start_ok = client.post(
        "/api/robot/start",
        headers=headers,
        json={
            "crop_name": "Tomato",
            "disease_name": "Early Blight",
            "field_zone": "Field Zone A",
            "auto_advance": False,
        },
    )
    assert start_ok.status_code == 200

    for _ in range(6):
        client.post("/api/robot/command", headers=headers, json={"command": "step"})

    agro_auth = client.post(
        "/api/robot/command",
        headers=headers,
        json={"command": "authorize_treatment"},
    )
    assert agro_auth.status_code == 403

    # Operator can authorize physical treatment and complete workflow
    _use_mock_firebase_token(monkeypatch, uid="op_1", role="operator")
    op_auth = client.post(
        "/api/robot/command",
        headers=headers,
        json={"command": "authorize_treatment"},
    )
    assert op_auth.status_code == 200
    assert op_auth.json()["state"] == "TREATMENT_IN_PROGRESS"
    assert op_auth.json()["authorized_by_uid"] == "op_1"

    done = client.post("/api/robot/command", headers=headers, json={"command": "step"})
    assert done.status_code == 200
    assert done.json()["state"] == "COMPLETED"


def test_detect_validation_and_firebase_storage_upload(monkeypatch):
    _use_mock_firebase_token(monkeypatch, uid="farmer_storage", role="farmer")
    fake_bucket = FakeStorageBucket()
    monkeypatch.setattr(storage_service, "is_firebase_configured", lambda: True)
    monkeypatch.setattr(storage_service, "get_storage_bucket", lambda: fake_bucket)

    headers = {"Authorization": "Bearer valid-jwt"}

    # Invalid image bytes -> 400
    bad_img = client.post(
        "/api/detect",
        headers=headers,
        files={"file": ("bad.png", b"not-an-image", "image/png")},
    )
    assert bad_img.status_code == 400

    # Invalid model_type -> 422
    bad_model = client.post(
        "/api/detect",
        headers=headers,
        files={"file": ("leaf.png", _make_leaf_image_bytes("blight"), "image/png")},
        data={"model_type": "invalid_model"},
    )
    assert bad_model.status_code == 422

    blight_bytes = _make_leaf_image_bytes("blight")
    for model_type in ("classical", "quantum", "hybrid"):
        res = client.post(
            "/api/detect",
            headers=headers,
            files={"file": (f"{model_type}.png", blight_bytes, "image/png")},
            data={"model_type": model_type, "field_zone": "Field Zone B"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["model_used"] == model_type
        assert body["storage_provider"] == "firebase_storage"
        assert body["storage_path"].startswith("leaf-images/farmer_storage/")
        assert body["image_url"].startswith("https://storage.googleapis.com/")
        assert len(fake_bucket.uploads) >= 1


def test_treatment_recommend_and_settings(monkeypatch):
    _use_mock_firebase_token(monkeypatch, uid="op_1", role="operator")
    headers = {"Authorization": "Bearer valid-jwt"}

    rec = client.post(
        "/api/treatment/recommend",
        headers=headers,
        json={"disease_name": "Early Blight", "crop_name": "Tomato"},
    )
    assert rec.status_code == 200
    assert "does not prescribe chemical" in rec.json()["disclaimer"].lower()

    upd = client.post(
        "/api/settings",
        headers=headers,
        json={"active_ai_model": "quantum", "robot_step_interval_sec": 1.5},
    )
    assert upd.status_code == 200
    assert upd.json()["active_ai_model"] == "quantum"
    client.post("/api/settings", headers=headers, json={"active_ai_model": "hybrid"})


def test_firestore_store_and_serverless_robot_progression(monkeypatch):
    fake_db = FakeFirestoreClient()
    fs_store = FirestoreStore()
    monkeypatch.setattr("app.database.firestore_store.get_firestore_client", lambda: fake_db)

    fs_store.ensure_seeded()
    assert len(fs_store.list_crops()) >= 5
    info = fs_store.lookup_disease_info("Early Blight", "Tomato")
    assert info is not None and info["disease_name"] == "Early Blight"

    det = fs_store.save_detection(
        filename="leaf.png",
        crop_name="Tomato",
        disease_name="Early Blight",
        is_healthy=False,
        confidence=91.2,
        severity="Moderate",
        field_zone="Field Zone A",
        model_used="hybrid",
        is_demo_predictor=True,
        features_summary={"greenness_index": 0.4},
        user_id="uid_fs",
        image_url="https://storage.googleapis.com/test/leaf.png",
        storage_path="leaf-images/uid_fs/leaf.png",
        storage_provider="firebase_storage",
    )
    assert fs_store.get_detection_by_id(det["id"])["disease_name"] == "Early Blight"
    assert fs_store.get_dashboard_metrics("uid_fs")["diseases_detected"] == 1

    # Verify serverless timestamp-based state progression without background threads
    robot_controller.execute_command("reset", actor_uid="test")
    robot_controller.start_task(
        crop_name="Tomato",
        disease_name="Early Blight",
        field_zone="Field Zone A",
        auto_advance=True,
        user_id="op_1",
    )
    # Backdate state_entered_at by 10 seconds to simulate time passing between Vercel invocations
    from app.models.db_models import get_persisted_robot_state, save_persisted_robot_state

    persisted = get_persisted_robot_state("AGRI-ROVER-01")
    persisted["state_entered_at"] = (
        datetime.now(timezone.utc) - timedelta(seconds=10)
    ).isoformat()
    save_persisted_robot_state("AGRI-ROVER-01", persisted)

    # Fresh controller instance (simulating new Vercel cold-start invocation)
    cold_controller = AutonomousRobotController("AGRI-ROVER-01")
    cold_controller._stop_event.set()
    st = cold_controller.get_status()
    assert st["state"] == "ARRIVED_AT_FIELD"
    assert st["awaiting_manual_authorization"] is True

    # Authorize and simulate one more interval -> COMPLETED
    cold_controller.execute_command("authorize_treatment", actor_uid="op_1")
    persisted2 = get_persisted_robot_state("AGRI-ROVER-01")
    persisted2["state_entered_at"] = (
        datetime.now(timezone.utc) - timedelta(seconds=3)
    ).isoformat()
    save_persisted_robot_state("AGRI-ROVER-01", persisted2)
    final_st = cold_controller.get_status()
    assert final_st["state"] == "COMPLETED"


def test_vercel_config_and_api_entrypoint():
    vercel_path = SMARTFARM_ROOT / "vercel.json"
    api_index_path = SMARTFARM_ROOT / "api" / "index.py"
    assert vercel_path.is_file()
    assert api_index_path.is_file()

    cfg = json.loads(vercel_path.read_text(encoding="utf-8"))
    assert cfg["outputDirectory"] == "frontend/dist"
    assert any(r["destination"] == "/api/index.py" for r in cfg["rewrites"])

    if str(SMARTFARM_ROOT) not in sys.path:
        sys.path.insert(0, str(SMARTFARM_ROOT))
    from api.index import app as vercel_app

    assert vercel_app is not None
    assert len(vercel_app.routes) >= 10
