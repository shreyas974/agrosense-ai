"""Service layer for expert-approved IPM treatment workflow recommendations."""

from typing import Optional

from app.database.db import ADVISORY_DISCLAIMER
from app.models.db_models import lookup_disease_info, save_treatment_recommendation
from app.schemas.api_schemas import TreatmentRequest, TreatmentResponse


def recommend_treatment(
    payload: TreatmentRequest, user_id: Optional[str] = None
) -> TreatmentResponse:
    info = lookup_disease_info(
        disease_name=payload.disease_name,
        crop_name=payload.crop_name,
    )

    if info:
        crop_name = payload.crop_name or info["crop_name"]
        disease_name = info["disease_name"]
        pathogen_type = info["pathogen_type"]
        severity = payload.severity or info["severity_default"]
        urgency = info["urgency"]
        treatment_category = info["treatment_category"]
        summary = info["summary"]
        workflow_steps = info["workflow_steps"]
        checklist = info["treatment_checklist"]
        safety_notes = info["safety_notes"]
        source_reference = info["source_reference"]
    else:
        crop_name = payload.crop_name or "General Crop"
        disease_name = payload.disease_name
        pathogen_type = "Unclassified Foliar Condition (Agronomist Verification Required)"
        severity = payload.severity or "Moderate"
        urgency = "Medium"
        treatment_category = "General Sanitation, Isolation & Extension Assessment"
        summary = (
            f"No specific catalog entry found for '{disease_name}'. Follow conservative "
            "Integrated Pest Management (IPM) quarantine, sanitation, and agronomist review."
        )
        workflow_steps = [
            "Isolate symptomatic plants and flag field zone coordinates.",
            "Capture high-resolution multi-angle leaf images for agronomist review.",
            "Avoid overhead irrigation to limit potential moisture-borne spread.",
            "Prepare general sanitation and diagnostic sampling kit at robot base camp.",
            "Hold physical intervention until manual operator and agronomist sign-off.",
        ]
        checklist = [
            "Sanitize robot chassis and pruning/sampling tools",
            "Load diagnostic leaf specimen pouch",
            "Verify sterile water rinse reservoir",
            "Confirm field zone boundary coordinates",
            "Await explicit manual operator authorization",
        ]
        safety_notes = [
            "Do not apply chemical agents without licensed agronomist prescription.",
            "Manual authorization is mandatory before physical actuation.",
        ]
        source_reference = "FAO General Integrated Pest Management (IPM) Standard"

    rec_id = save_treatment_recommendation(
        detection_id=payload.detection_id,
        crop_name=crop_name,
        disease_name=disease_name,
        severity=severity,
        treatment_category=treatment_category,
        workflow_steps=workflow_steps,
        checklist=checklist,
        user_id=user_id,
    )

    is_healthy = disease_name.strip().lower() == "healthy"
    return TreatmentResponse(
        recommendation_id=rec_id,
        crop_name=crop_name,
        disease_name=disease_name,
        pathogen_type=pathogen_type,
        severity=severity,
        urgency=urgency,
        treatment_category=treatment_category,
        summary=summary,
        workflow_steps=workflow_steps,
        treatment_checklist=checklist,
        safety_notes=safety_notes,
        disclaimer=ADVISORY_DISCLAIMER,
        source_reference=source_reference,
        requires_manual_authorization=not is_healthy,
    )
