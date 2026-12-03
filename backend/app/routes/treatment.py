"""Treatment recommendation route with Firebase Auth."""

from fastapi import APIRouter, Depends

from app.auth.firebase_auth import AuthenticatedUser, get_current_user
from app.schemas.api_schemas import TreatmentRequest, TreatmentResponse
from app.services.treatment_service import recommend_treatment

router = APIRouter(prefix="/api", tags=["Treatment"])


@router.post("/treatment/recommend", response_model=TreatmentResponse)
def get_treatment_recommendation(
    payload: TreatmentRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> TreatmentResponse:
    return recommend_treatment(payload, user_id=user.uid)
