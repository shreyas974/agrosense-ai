"""Autonomous robot control and telemetry routes with RBAC authorization."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth.firebase_auth import (
    AuthenticatedUser,
    get_current_user,
    require_roles,
)
from app.schemas.api_schemas import (
    RobotCommandRequest,
    RobotJobRecord,
    RobotStartRequest,
    RobotStatusResponse,
)
from app.services.robot_service import (
    get_robot_jobs,
    get_robot_status,
    send_robot_command,
    start_robot_workflow,
)

router = APIRouter(prefix="/api/robot", tags=["Robot Control"])


@router.post("/start", response_model=RobotStatusResponse)
def start_robot_task(
    payload: RobotStartRequest,
    user: AuthenticatedUser = Depends(require_roles("operator", "agronomist", "admin")),
) -> RobotStatusResponse:
    try:
        return start_robot_workflow(payload, user_id=user.uid)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/status", response_model=RobotStatusResponse)
def robot_status(
    _user: AuthenticatedUser = Depends(get_current_user),
) -> RobotStatusResponse:
    return get_robot_status()


@router.get("/jobs", response_model=List[RobotJobRecord])
def robot_jobs(
    limit: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(get_current_user),
) -> List[RobotJobRecord]:
    # Farmers only view their own dispatched jobs; staff view all farm jobs
    scope_uid = user.uid if user.role == "farmer" else None
    return get_robot_jobs(limit=limit, user_id=scope_uid)


@router.post("/command", response_model=RobotStatusResponse)
def robot_command(
    payload: RobotCommandRequest,
    user: AuthenticatedUser = Depends(require_roles("operator", "agronomist", "admin")),
) -> RobotStatusResponse:
    if payload.command == "authorize_treatment" and user.role not in {"operator", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only 'operator' or 'admin' roles may authorize physical treatment dispensing.",
        )

    try:
        return send_robot_command(payload, actor_uid=user.uid)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
