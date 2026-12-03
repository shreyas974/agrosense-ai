"""Service layer for AI leaf disease detection and Firebase Storage upload."""

from typing import Optional

from app.ai.predictor import predictor_registry
from app.models.db_models import get_app_setting, save_detection
from app.schemas.api_schemas import DetectionResponse, FeatureSummary
from app.services.storage_service import upload_leaf_image


def run_disease_detection(
    image_bytes: bytes,
    filename: str,
    content_type: str = "image/png",
    model_type: Optional[str] = None,
    field_zone: str = "Field Zone A",
    crop_hint: Optional[str] = None,
    user_id: Optional[str] = None,
    user_email: Optional[str] = None,
) -> DetectionResponse:
    selected_model = (
        model_type.lower().strip()
        if model_type and model_type.strip()
        else get_app_setting("active_ai_model", "hybrid")
    )

    prediction, prob_map, summary = predictor_registry.predict_from_bytes(
        image_bytes=image_bytes,
        filename=filename,
        model_type=selected_model,
        crop_hint=crop_hint,
    )

    storage_meta = upload_leaf_image(
        image_bytes=image_bytes,
        filename=filename or "leaf_sample.png",
        content_type=content_type,
        user_id=user_id,
        field_zone=field_zone or "Field Zone A",
    )

    saved = save_detection(
        filename=filename or "leaf_sample.png",
        crop_name=prediction["crop_name"],
        disease_name=prediction["disease_name"],
        is_healthy=prediction["is_healthy"],
        confidence=prediction["confidence"],
        severity=prediction["severity"],
        field_zone=field_zone or "Field Zone A",
        model_used=prediction["model_used"],
        is_demo_predictor=prediction["is_demo_predictor"],
        features_summary=summary,
        user_id=user_id,
        user_email=user_email,
        image_url=storage_meta.get("image_url"),
        storage_path=storage_meta.get("storage_path"),
        storage_provider=storage_meta.get("storage_provider") or "none",
    )

    return DetectionResponse(
        detection_id=saved["id"],
        filename=saved["filename"],
        crop_name=saved["crop_name"],
        disease_name=saved["disease_name"],
        is_healthy=saved["is_healthy"],
        confidence=saved["confidence"],
        severity=saved["severity"],
        field_zone=saved["field_zone"],
        model_used=prediction["model_used"],
        model_label=prediction["model_label"],
        is_demo_predictor=prediction["is_demo_predictor"],
        model_note=prediction["model_note"],
        class_probabilities=prob_map,
        features_summary=FeatureSummary(**summary),
        user_id=saved.get("user_id"),
        image_url=saved.get("image_url"),
        storage_path=saved.get("storage_path"),
        storage_provider=saved.get("storage_provider", "none"),
        created_at=saved["created_at"],
    )
