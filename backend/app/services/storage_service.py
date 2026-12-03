"""Firebase Storage upload service for crop leaf images."""

import re
import uuid
from datetime import timedelta
from typing import Dict, Optional

from app.firebase_client import get_storage_bucket, is_firebase_configured


def _sanitize_filename(filename: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9._-]+", "_", (filename or "leaf.png").strip())
    return clean[:80] or "leaf.png"


def upload_leaf_image(
    image_bytes: bytes,
    filename: str,
    content_type: str = "image/png",
    user_id: Optional[str] = None,
    field_zone: str = "Field Zone A",
) -> Dict[str, Optional[str]]:
    """
    Upload a validated crop leaf image to Firebase Storage when configured.
    Returns storage metadata (`storage_provider`, `storage_path`, `image_url`).
    """
    if not is_firebase_configured():
        return {
            "storage_provider": "none",
            "storage_path": None,
            "image_url": None,
        }

    bucket = get_storage_bucket()
    if bucket is None:
        return {
            "storage_provider": "none",
            "storage_path": None,
            "image_url": None,
        }

    uid_segment = re.sub(r"[^a-zA-Z0-9_-]+", "_", user_id or "anonymous")
    safe_name = _sanitize_filename(filename)
    object_path = f"leaf-images/{uid_segment}/{uuid.uuid4().hex}_{safe_name}"

    blob = bucket.blob(object_path)
    blob.metadata = {
        "uploaded_by": uid_segment,
        "field_zone": field_zone,
    }
    blob.upload_from_string(image_bytes, content_type=content_type or "image/png")

    image_url: Optional[str] = None
    try:
        image_url = blob.generate_signed_url(
            version="v4",
            expiration=timedelta(days=7),
            method="GET",
        )
    except Exception:
        image_url = f"gs://{bucket.name}/{object_path}"

    return {
        "storage_provider": "firebase_storage",
        "storage_path": object_path,
        "image_url": image_url,
    }
