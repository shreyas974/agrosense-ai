"""Vercel Python Serverless ASGI entrypoint exporting the SmartFarm AI FastAPI app."""

import os
import sys
from pathlib import Path

os.environ.setdefault("SERVERLESS_MODE", "true")

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402, F401
from app.models.db_models import init_datastore  # noqa: E402

try:
    init_datastore()
except Exception:
    pass
