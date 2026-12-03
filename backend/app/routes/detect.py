"""Disease detection route with Firebase Auth and Firebase Storage integration."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.ai.preprocessing import ImageValidationError
from app.auth.firebase_auth import AuthenticatedUser, get_current_user
from app.schemas.api_schemas import DetectionResponse
from app.services.detection_service import run_disease_detection

router = APIRouter(prefix="/api", tags=["Disease Detection"])


@router.post("/detect", response_model=DetectionResponse)
async def detect_disease(
    file: UploadFile = File(...),
    model_type: Optional[str] = Form(default=None),
    field_zone: str = Form(default="Field Zone A"),
    crop_hint: Optional[str] = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> DetectionResponse:
    if not file:
        raise HTTPException(status_code=400, detail="Leaf image file is required.")

    allowed_prefixes = ("image/", "application/octet-stream")
    if file.content_type and not any(
        file.content_type.startswith(p) for p in allowed_prefixes
    ):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported content type '{file.content_type}'. Upload a PNG/JPG leaf image.",
        )

    if model_type and model_type.strip().lower() not in {"classical", "quantum", "hybrid"}:
        raise HTTPException(
            status_code=422,
            detail="Invalid model_type. Must be one of: classical, quantum, hybrid.",
        )

    image_bytes = await file.read()
    try:
        return run_disease_detection(
            image_bytes=image_bytes,
            filename=file.filename or "leaf_sample.png",
            content_type=file.content_type or "image/png",
            model_type=model_type,
            field_zone=field_zone.strip() or "Field Zone A",
            crop_hint=crop_hint,
            user_id=user.uid,
            user_email=user.email,
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
