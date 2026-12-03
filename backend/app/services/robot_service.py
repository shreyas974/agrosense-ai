"""Service layer bridging robot API endpoints, Firestore/SQLite task logs, and state machine."""

from typing import List, Optional

from app.models.db_models import (
    get_detection_by_id,
    list_robot_tasks,
    lookup_disease_info,
)
from app.robot.state_machine import robot_controller
from app.schemas.api_schemas import (
    ChecklistItem,
    RobotCommandRequest,
    RobotJobRecord,
    RobotStartRequest,
    RobotStatusResponse,
)


def start_robot_workflow(
    payload: RobotStartRequest, user_id: Optional[str] = None
) -> RobotStatusResponse:
    crop_name = payload.crop_name
    disease_name = payload.disease_name
    field_zone = payload.field_zone or "Field Zone A"
    checklist_items = payload.treatment_checklist

    if payload.detection_id is not None:
        det = get_detection_by_id(payload.detection_id)
        if not det:
            raise LookupError(f"Detection ID {payload.detection_id} not found.")
        crop_name = crop_name or det["crop_name"]
        disease_name = disease_name or det["disease_name"]
        field_zone = payload.field_zone or det["field_zone"]

    if not crop_name or not disease_name:
        raise ValueError(
            "Provide either detection_id or both crop_name and disease_name."
        )

    if not checklist_items:
        disease_info = lookup_disease_info(disease_name, crop_name)
        if disease_info:
            checklist_items = disease_info["treatment_checklist"]

    status = robot_controller.start_task(
        crop_name=crop_name,
        disease_name=disease_name,
        field_zone=field_zone,
        detection_id=payload.detection_id,
        checklist_items=checklist_items,
        auto_advance=payload.auto_advance,
        user_id=user_id,
    )
    return RobotStatusResponse(**status)


def get_robot_status() -> RobotStatusResponse:
    return RobotStatusResponse(**robot_controller.get_status())


def get_robot_jobs(
    limit: int = 50, user_id: Optional[str] = None
) -> List[RobotJobRecord]:
    rows = list_robot_tasks(limit=limit, user_id=user_id)
    jobs: List[RobotJobRecord] = []
    for row in rows:
        jobs.append(
            RobotJobRecord(
                id=row["id"],
                detection_id=row.get("detection_id"),
                crop_name=row["crop_name"],
                disease_name=row["disease_name"],
                field_zone=row["field_zone"],
                current_state=row["current_state"],
                status=row["status"],
                manual_authorized=row["manual_authorized"],
                emergency_stopped=row["emergency_stopped"],
                checklist=[ChecklistItem(**c) for c in row["checklist"]],
                notes=row.get("notes"),
                user_id=row.get("user_id"),
                authorized_by_uid=row.get("authorized_by_uid"),
                created_at=row["created_at"],
                updated_at=row["updated_at"],
                completed_at=row.get("completed_at"),
            )
        )
    return jobs


def send_robot_command(
    payload: RobotCommandRequest, actor_uid: Optional[str] = None
) -> RobotStatusResponse:
    status = robot_controller.execute_command(
        command=payload.command,
        reason=payload.reason,
        actor_uid=actor_uid,
    )
    return RobotStatusResponse(**status)
