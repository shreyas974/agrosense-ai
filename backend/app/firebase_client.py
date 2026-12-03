"""Firebase Admin SDK initialization and connection diagnostics (credentials never logged/exposed)."""

import base64
import json
from pathlib import Path
from typing import Any, Dict, Optional

from app.config import (
    FIREBASE_PROJECT_ID,
    FIREBASE_SERVICE_ACCOUNT_JSON,
    FIREBASE_SERVICE_ACCOUNT_PATH,
    FIREBASE_STORAGE_BUCKET,
)

try:
    import firebase_admin
    from firebase_admin import auth as fb_auth
    from firebase_admin import credentials as fb_credentials
    from firebase_admin import firestore as fb_firestore
    from firebase_admin import storage as fb_storage

    FIREBASE_SDK_INSTALLED = True
except Exception:
    firebase_admin = None
    fb_auth = None
    fb_credentials = None
    fb_firestore = None
    fb_storage = None
    FIREBASE_SDK_INSTALLED = False


_firebase_app = None
_init_error: Optional[str] = None


def _parse_service_account_json(raw: str) -> Optional[Dict[str, Any]]:
    if not raw:
        return None
    text = raw.strip()
    if text.startswith("{"):
        return json.loads(text)
    # Support base64-encoded JSON for Vercel environment variables
    decoded = base64.b64decode(text).decode("utf-8")
    return json.loads(decoded)


def is_firebase_configured() -> bool:
    if not FIREBASE_SDK_INSTALLED:
        return False
    if FIREBASE_SERVICE_ACCOUNT_JSON:
        return True
    if FIREBASE_SERVICE_ACCOUNT_PATH and Path(FIREBASE_SERVICE_ACCOUNT_PATH).is_file():
        return True
    return False


def get_firebase_app():
    """Initialize or return the singleton Firebase Admin app. Returns None if unconfigured."""
    global _firebase_app, _init_error
    if _firebase_app is not None:
        return _firebase_app
    if not FIREBASE_SDK_INSTALLED:
        _init_error = "firebase-admin package is not installed."
        return None

    try:
        if firebase_admin._apps:
            _firebase_app = firebase_admin.get_app()
            return _firebase_app

        cred = None
        if FIREBASE_SERVICE_ACCOUNT_JSON:
            info = _parse_service_account_json(FIREBASE_SERVICE_ACCOUNT_JSON)
            cred = fb_credentials.Certificate(info)
        elif FIREBASE_SERVICE_ACCOUNT_PATH and Path(FIREBASE_SERVICE_ACCOUNT_PATH).is_file():
            cred = fb_credentials.Certificate(FIREBASE_SERVICE_ACCOUNT_PATH)
        else:
            _init_error = "Firebase credentials not configured in environment."
            return None

        options: Dict[str, Any] = {}
        if FIREBASE_PROJECT_ID:
            options["projectId"] = FIREBASE_PROJECT_ID
        if FIREBASE_STORAGE_BUCKET:
            options["storageBucket"] = FIREBASE_STORAGE_BUCKET

        _firebase_app = firebase_admin.initialize_app(cred, options or None)
        _init_error = None
        return _firebase_app
    except Exception as exc:
        # Store sanitized error type/message without echoing raw credentials
        _init_error = f"Firebase initialization failed: {type(exc).__name__}"
        return None


def get_firestore_client():
    app = get_firebase_app()
    if app is None:
        return None
    return fb_firestore.client(app=app)


def get_storage_bucket():
    app = get_firebase_app()
    if app is None or not FIREBASE_STORAGE_BUCKET:
        return None
    return fb_storage.bucket(name=FIREBASE_STORAGE_BUCKET, app=app)


def verify_firebase_id_token(id_token: str) -> Dict[str, Any]:
    app = get_firebase_app()
    if app is None:
        raise RuntimeError("Firebase Authentication is not configured.")
    return fb_auth.verify_id_token(id_token, app=app, check_revoked=False)


def check_firebase_connections() -> Dict[str, Any]:
    """
    Verify Firebase SDK, Auth, Firestore, and Storage status safely.
    Never exposes credential values or private keys.
    """
    configured = is_firebase_configured()
    app = get_firebase_app() if configured else None

    firestore_ok = False
    storage_ok = False
    firestore_error: Optional[str] = None
    storage_error: Optional[str] = None

    if app is not None:
        try:
            client = get_firestore_client()
            if client is not None:
                # Lightweight read check
                list(client.collection("app_settings").limit(1).stream())
                firestore_ok = True
        except Exception as exc:
            firestore_error = f"{type(exc).__name__}: {exc}"

        if FIREBASE_STORAGE_BUCKET:
            try:
                bucket = get_storage_bucket()
                if bucket is not None and bucket.exists():
                    storage_ok = True
                else:
                    storage_error = "Configured storage bucket not found or inaccessible."
            except Exception as exc:
                storage_error = f"{type(exc).__name__}: {exc}"
        else:
            storage_error = "FIREBASE_STORAGE_BUCKET is not configured."

    return {
        "sdk_installed": FIREBASE_SDK_INSTALLED,
        "credentials_configured": configured,
        "app_initialized": app is not None,
        "auth_ready": app is not None,
        "firestore_connected": firestore_ok,
        "storage_connected": storage_ok,
        "storage_bucket_configured": bool(FIREBASE_STORAGE_BUCKET),
        "project_id_configured": bool(FIREBASE_PROJECT_ID),
        "init_error": _init_error,
        "firestore_error": firestore_error,
        "storage_error": storage_error,
    }
