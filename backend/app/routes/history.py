"""Dashboard summary and history routes with user-scoped authorization."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, Query

from app.auth.firebase_auth import AuthenticatedUser, get_current_user
from app.models.db_models import (
    get_dashboard_metrics,
    list_crops,
    list_detections,
    list_robot_tasks,
    list_treatment_recommendations,
)
from app.robot.state_machine import robot_controller

router = APIRouter(prefix="/api", tags=["Dashboard & History"])


@router.get("/dashboard/summary")
def dashboard_summary(
    user: AuthenticatedUser = Depends(get_current_user),
) -> Dict[str, Any]:
    scope_uid = user.uid if user.role == "farmer" else None
    metrics = get_dashboard_metrics(user_id=scope_uid)
    return {
        **metrics,
        "robot_status": robot_controller.get_status(),
        "recent_detections": list_detections(limit=6, user_id=scope_uid),
        "recent_robot_tasks": list_robot_tasks(limit=5, user_id=scope_uid),
    }


@router.get("/history")
def full_history(
    limit: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(get_current_user),
) -> Dict[str, Any]:
    scope_uid = user.uid if user.role == "farmer" else None
    return {
        "detections": list_detections(limit=limit, user_id=scope_uid),
        "treatments": list_treatment_recommendations(limit=limit, user_id=scope_uid),
        "robot_tasks": list_robot_tasks(limit=limit, user_id=scope_uid),
        "crops": list_crops(),
    }
