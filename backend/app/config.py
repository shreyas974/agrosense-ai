"""Configuration settings for SmartFarm AI backend (Firebase + Vercel ready)."""

import os
from pathlib import Path
import tempfile

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env_file() -> None:
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


_load_env_file()

APP_NAME = os.getenv("APP_NAME", "SmartFarm AI")
APP_VERSION = "2.0.0-firebase"
APP_ENV = os.getenv("APP_ENV", "development")
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

IS_VERCEL = os.getenv("VERCEL", "").strip() == "1"
IS_SERVERLESS = (
    IS_VERCEL
    or os.getenv("SERVERLESS_MODE", "false").strip().lower() in {"1", "true", "yes"}
)

# Firebase configuration (supply via env vars; never hardcode credentials)
FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "").strip()
FIREBASE_STORAGE_BUCKET = os.getenv("FIREBASE_STORAGE_BUCKET", "").strip()
FIREBASE_SERVICE_ACCOUNT_JSON = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
FIREBASE_SERVICE_ACCOUNT_PATH = os.getenv(
    "FIREBASE_SERVICE_ACCOUNT_PATH",
    os.getenv("GOOGLE_APPLICATION_CREDENTIALS", ""),
).strip()

# Storage backend: auto (Firestore if configured, else SQLite locally), firestore, sqlite
STORAGE_BACKEND = os.getenv("STORAGE_BACKEND", "auto").strip().lower()
if STORAGE_BACKEND not in {"auto", "firestore", "sqlite"}:
    STORAGE_BACKEND = "auto"

# Auth enforcement: true by default so protected routes require Firebase ID tokens
AUTH_REQUIRED = os.getenv("AUTH_REQUIRED", "true").strip().lower() in {
    "1",
    "true",
    "yes",
}
DEV_FALLBACK_ROLE = os.getenv("DEV_FALLBACK_ROLE", "operator").strip().lower()

# Local SQLite fallback path (used only when Firebase credentials are absent in local dev/tests)
if IS_SERVERLESS:
    DATABASE_PATH = str(Path(tempfile.gettempdir()) / "smartfarm.db")
else:
    DATABASE_PATH = str(
        Path(os.getenv("DATABASE_PATH", str(BASE_DIR / "smartfarm.db"))).resolve()
    )

UPLOAD_DIR = (
    str(Path(tempfile.gettempdir()) / "smartfarm_uploads")
    if IS_SERVERLESS
    else str((BASE_DIR / "uploads").resolve())
)
os.makedirs(UPLOAD_DIR, exist_ok=True)

DEFAULT_AI_MODEL = os.getenv("DEFAULT_AI_MODEL", "hybrid").lower()
if DEFAULT_AI_MODEL not in {"classical", "quantum", "hybrid"}:
    DEFAULT_AI_MODEL = "hybrid"

ROBOT_STEP_INTERVAL_SEC = float(os.getenv("ROBOT_STEP_INTERVAL_SEC", "2.0"))
ROBOT_TRANSPORT_MODE = os.getenv("ROBOT_TRANSPORT_MODE", "simulated_ros2_mqtt")
MQTT_BROKER_URL = os.getenv("MQTT_BROKER_URL", "mqtt://localhost:1883")
ROS2_DOMAIN_ID = int(os.getenv("ROS2_DOMAIN_ID", "42"))

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
