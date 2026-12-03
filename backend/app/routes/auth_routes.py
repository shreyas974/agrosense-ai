"""Authenticated user inspection route."""

from fastapi import APIRouter, Depends

from app.auth.firebase_auth import AuthenticatedUser, get_current_user
from app.schemas.api_schemas import UserProfileResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/me", response_model=UserProfileResponse)
def get_me(user: AuthenticatedUser = Depends(get_current_user)) -> UserProfileResponse:
    return UserProfileResponse(**user.model_dump())
