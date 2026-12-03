"""Unified persistence repository supporting Cloud Firestore (primary) and SQLite fallback."""

import json
from typing import Any, Dict, List, Optional

from app.config import STORAGE_BACKEND
from app.database.db import (
    ADVISORY_DISCLAIMER,
    check_db_health as sqlite_check_health,
    get_connection,
    get_setting as sqlite_get_setting,
    init_db as sqlite_init_db,
    set_setting as sqlite_set_setting,
    utc_now_iso,
)
from app.database.firestore_store import firestore_store
from app.firebase_client import is_firebase_configured


def active_storage_backend() -> str:
    """Resolve active persistence backend ('firestore' or 'sqlite')."""
    if STORAGE_BACKEND == "firestore":
        return "firestore"
    if STORAGE_BACKEND == "sqlite":
        return "sqlite"
    # 'auto': prefer Firestore whenever Firebase credentials are configured
    return "firestore" if is_firebase_configured() else "sqlite"


def init_datastore() -> str:
    backend = active_storage_backend()
    if backend == "firestore":
        firestore_store.ensure_seeded()
    else:
        sqlite_init_db()
    return backend


def check_datastore_health() -> bool:
    if active_storage_backend() == "firestore":
        return firestore_store.check_health()
    return sqlite_check_health()


def get_app_setting(key: str, default: str) -> str:
    if active_storage_backend() == "firestore":
        return firestore_store.get_setting(key, default)
    return sqlite_get_setting(key, default)


def set_app_setting(key: str, value: str) -> None:
    if active_storage_backend() == "firestore":
        firestore_store.set_setting(key, value)
        return
    sqlite_set_setting(key, value)


def save_detection(
    filename: str,
    crop_name: str,
    disease_name: str,
    is_healthy: bool,
    confidence: float,
    severity: str,
    field_zone: str,
    model_used: str,
    is_demo_predictor: bool,
    features_summary: Dict[str, Any],
    user_id: Optional[str] = None,
    user_email: Optional[str] = None,
    image_url: Optional[str] = None,
    storage_path: Optional[str] = None,
    storage_provider: str = "none",
) -> Dict[str, Any]:
    if active_storage_backend() == "firestore":
        return firestore_store.save_detection(
            filename=filename,
            crop_name=crop_name,
            disease_name=disease_name,
            is_healthy=is_healthy,
            confidence=confidence,
            severity=severity,
            field_zone=field_zone,
            model_used=model_used,
            is_demo_predictor=is_demo_predictor,
            features_summary=features_summary,
            user_id=user_id,
            user_email=user_email,
            image_url=image_url,
            storage_path=storage_path,
            storage_provider=storage_provider,
        )

    created_at = utc_now_iso()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO detections (
                filename, crop_name, disease_name, is_healthy, confidence,
                severity, field_zone, model_used, is_demo_predictor,
                features_json, user_id, user_email, image_url, storage_path,
                storage_provider, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                filename,
                crop_name,
                disease_name,
                1 if is_healthy else 0,
                float(confidence),
                severity,
                field_zone,
                model_used,
                1 if is_demo_predictor else 0,
                json.dumps(features_summary),
                user_id,
                user_email,
                image_url,
                storage_path,
                storage_provider,
                created_at,
            ),
        )
        detection_id = cursor.lastrowid
    return {
        "id": detection_id,
        "filename": filename,
        "crop_name": crop_name,
        "disease_name": disease_name,
        "is_healthy": is_healthy,
        "confidence": float(confidence),
        "severity": severity,
        "field_zone": field_zone,
        "model_used": model_used,
        "is_demo_predictor": is_demo_predictor,
        "features_summary": features_summary,
        "user_id": user_id,
        "user_email": user_email,
        "image_url": image_url,
        "storage_path": storage_path,
        "storage_provider": storage_provider,
        "created_at": created_at,
    }


def get_detection_by_id(detection_id: Any) -> Optional[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.get_detection_by_id(detection_id)

    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM detections WHERE id = ?", (detection_id,)
        ).fetchone()
    if not row:
        return None
    return _row_to_detection(row)


def list_detections(
    limit: int = 50, user_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.list_detections(limit=limit, user_id=user_id)

    with get_connection() as conn:
        if user_id:
            rows = conn.execute(
                "SELECT * FROM detections WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM detections ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
    return [_row_to_detection(r) for r in rows]


def _row_to_detection(row: Any) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "filename": row["filename"],
        "crop_name": row["crop_name"],
        "disease_name": row["disease_name"],
        "is_healthy": bool(row["is_healthy"]),
        "confidence": row["confidence"],
        "severity": row["severity"],
        "field_zone": row["field_zone"],
        "model_used": row["model_used"],
        "is_demo_predictor": bool(row["is_demo_predictor"]),
        "features_summary": json.loads(row["features_json"]),
        "user_id": row["user_id"],
        "user_email": row["user_email"],
        "image_url": row["image_url"],
        "storage_path": row["storage_path"],
        "storage_provider": row["storage_provider"] or "none",
        "created_at": row["created_at"],
    }


def lookup_disease_info(
    disease_name: str, crop_name: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.lookup_disease_info(disease_name, crop_name)

    with get_connection() as conn:
        if crop_name:
            row = conn.execute(
                """
                SELECT * FROM diseases
                WHERE LOWER(disease_name) = LOWER(?) AND LOWER(crop_name) = LOWER(?)
                LIMIT 1
                """,
                (disease_name.strip(), crop_name.strip()),
            ).fetchone()
            if row:
                return _row_to_disease(row)

        row = conn.execute(
            """
            SELECT * FROM diseases
            WHERE LOWER(disease_name) = LOWER(?)
            LIMIT 1
            """,
            (disease_name.strip(),),
        ).fetchone()
        if row:
            return _row_to_disease(row)

        row = conn.execute(
            """
            SELECT * FROM diseases
            WHERE LOWER(disease_name) LIKE LOWER(?)
            LIMIT 1
            """,
            (f"%{disease_name.strip()}%",),
        ).fetchone()
        return _row_to_disease(row) if row else None


def _row_to_disease(row: Any) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "crop_name": row["crop_name"],
        "disease_name": row["disease_name"],
        "pathogen_type": row["pathogen_type"],
        "symptoms": row["symptoms"],
        "severity_default": row["severity_default"],
        "urgency": row["urgency"],
        "treatment_category": row["treatment_category"],
        "summary": row["summary"],
        "workflow_steps": json.loads(row["workflow_steps_json"]),
        "treatment_checklist": json.loads(row["treatment_checklist_json"]),
        "safety_notes": json.loads(row["safety_notes_json"]),
        "source_reference": row["source_reference"],
    }


def save_treatment_recommendation(
    detection_id: Optional[Any],
    crop_name: str,
    disease_name: str,
    severity: str,
    treatment_category: str,
    workflow_steps: List[str],
    checklist: List[str],
    user_id: Optional[str] = None,
) -> Any:
    if active_storage_backend() == "firestore":
        return firestore_store.save_treatment_recommendation(
            detection_id=detection_id,
            crop_name=crop_name,
            disease_name=disease_name,
            severity=severity,
            treatment_category=treatment_category,
            workflow_steps=workflow_steps,
            checklist=checklist,
            user_id=user_id,
        )

    created_at = utc_now_iso()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO treatment_recommendations (
                detection_id, crop_name, disease_name, severity,
                treatment_category, workflow_steps_json, checklist_json,
                disclaimer, user_id, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(detection_id) if detection_id is not None else None,
                crop_name,
                disease_name,
                severity,
                treatment_category,
                json.dumps(workflow_steps),
                json.dumps(checklist),
                ADVISORY_DISCLAIMER,
                user_id,
                created_at,
            ),
        )
        return int(cursor.lastrowid)


def list_treatment_recommendations(
    limit: int = 50, user_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.list_treatment_recommendations(
            limit=limit, user_id=user_id
        )

    with get_connection() as conn:
        if user_id:
            rows = conn.execute(
                """
                SELECT * FROM treatment_recommendations
                WHERE user_id = ?
                ORDER BY id DESC LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM treatment_recommendations ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
    return [
        {
            "id": r["id"],
            "detection_id": r["detection_id"],
            "crop_name": r["crop_name"],
            "disease_name": r["disease_name"],
            "severity": r["severity"],
            "treatment_category": r["treatment_category"],
            "workflow_steps": json.loads(r["workflow_steps_json"]),
            "checklist": json.loads(r["checklist_json"]),
            "disclaimer": r["disclaimer"],
            "user_id": r["user_id"],
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def list_crops() -> List[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.list_crops()

    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM crops ORDER BY name ASC").fetchall()
    return [dict(r) for r in rows]


def create_robot_task(
    detection_id: Optional[Any],
    crop_name: str,
    disease_name: str,
    field_zone: str,
    current_state: str,
    checklist: List[Dict[str, Any]],
    state_history: List[Dict[str, Any]],
    notes: Optional[str] = None,
    user_id: Optional[str] = None,
) -> Any:
    if active_storage_backend() == "firestore":
        return firestore_store.create_robot_task(
            detection_id=detection_id,
            crop_name=crop_name,
            disease_name=disease_name,
            field_zone=field_zone,
            current_state=current_state,
            checklist=checklist,
            state_history=state_history,
            notes=notes,
            user_id=user_id,
        )

    now = utc_now_iso()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO robot_tasks (
                detection_id, crop_name, disease_name, field_zone,
                current_state, status, manual_authorized, emergency_stopped,
                checklist_json, state_history_json, notes, user_id,
                created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(detection_id) if detection_id is not None else None,
                crop_name,
                disease_name,
                field_zone,
                current_state,
                "ACTIVE",
                json.dumps(checklist),
                json.dumps(state_history),
                notes,
                user_id,
                now,
                now,
            ),
        )
        return int(cursor.lastrowid)


def update_robot_task(
    task_id: Any,
    current_state: str,
    status: str,
    manual_authorized: bool,
    emergency_stopped: bool,
    checklist: List[Dict[str, Any]],
    state_history: List[Dict[str, Any]],
    notes: Optional[str] = None,
    completed: bool = False,
    authorized_by_uid: Optional[str] = None,
) -> None:
    if active_storage_backend() == "firestore":
        firestore_store.update_robot_task(
            task_id=task_id,
            current_state=current_state,
            status=status,
            manual_authorized=manual_authorized,
            emergency_stopped=emergency_stopped,
            checklist=checklist,
            state_history=state_history,
            notes=notes,
            completed=completed,
            authorized_by_uid=authorized_by_uid,
        )
        return

    now = utc_now_iso()
    completed_at = now if completed else None
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE robot_tasks
            SET current_state = ?,
                status = ?,
                manual_authorized = ?,
                emergency_stopped = ?,
                checklist_json = ?,
                state_history_json = ?,
                notes = COALESCE(?, notes),
                authorized_by_uid = COALESCE(?, authorized_by_uid),
                updated_at = ?,
                completed_at = COALESCE(?, completed_at)
            WHERE id = ?
            """,
            (
                current_state,
                status,
                1 if manual_authorized else 0,
                1 if emergency_stopped else 0,
                json.dumps(checklist),
                json.dumps(state_history),
                notes,
                authorized_by_uid,
                now,
                completed_at,
                task_id,
            ),
        )


def list_robot_tasks(
    limit: int = 50, user_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.list_robot_tasks(limit=limit, user_id=user_id)

    with get_connection() as conn:
        if user_id:
            rows = conn.execute(
                "SELECT * FROM robot_tasks WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM robot_tasks ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
    return [
        {
            "id": r["id"],
            "detection_id": r["detection_id"],
            "crop_name": r["crop_name"],
            "disease_name": r["disease_name"],
            "field_zone": r["field_zone"],
            "current_state": r["current_state"],
            "status": r["status"],
            "manual_authorized": bool(r["manual_authorized"]),
            "emergency_stopped": bool(r["emergency_stopped"]),
            "checklist": json.loads(r["checklist_json"]),
            "state_history": json.loads(r["state_history_json"]),
            "notes": r["notes"],
            "user_id": r["user_id"],
            "authorized_by_uid": r["authorized_by_uid"],
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
            "completed_at": r["completed_at"],
        }
        for r in rows
    ]


def get_persisted_robot_state(robot_id: str) -> Optional[Dict[str, Any]]:
    if active_storage_backend() == "firestore":
        return firestore_store.get_robot_state(robot_id)

    with get_connection() as conn:
        row = conn.execute(
            "SELECT state_json FROM robot_state WHERE robot_id = ?", (robot_id,)
        ).fetchone()
    if not row:
        return None
    return json.loads(row["state_json"])


def save_persisted_robot_state(robot_id: str, state_doc: Dict[str, Any]) -> None:
    if active_storage_backend() == "firestore":
        firestore_store.save_robot_state(robot_id, state_doc)
        return

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO robot_state (robot_id, state_json, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(robot_id) DO UPDATE SET
                state_json = excluded.state_json,
                updated_at = excluded.updated_at
            """,
            (robot_id, json.dumps(state_doc), utc_now_iso()),
        )


def get_dashboard_metrics(user_id: Optional[str] = None) -> Dict[str, Any]:
    if active_storage_backend() == "firestore":
        return firestore_store.get_dashboard_metrics(user_id=user_id)

    where_clause = " WHERE user_id = ?" if user_id else ""
    params = (user_id,) if user_id else ()

    with get_connection() as conn:
        total_scanned = conn.execute(
            f"SELECT COUNT(*) AS cnt FROM detections{where_clause}", params
        ).fetchone()["cnt"]
        if user_id:
            diseases_detected = conn.execute(
                "SELECT COUNT(*) AS cnt FROM detections WHERE user_id = ? AND is_healthy = 0",
                params,
            ).fetchone()["cnt"]
            healthy_crops = conn.execute(
                "SELECT COUNT(*) AS cnt FROM detections WHERE user_id = ? AND is_healthy = 1",
                params,
            ).fetchone()["cnt"]
            active_tasks = conn.execute(
                "SELECT COUNT(*) AS cnt FROM robot_tasks WHERE user_id = ? AND status = 'ACTIVE'",
                params,
            ).fetchone()["cnt"]
        else:
            diseases_detected = conn.execute(
                "SELECT COUNT(*) AS cnt FROM detections WHERE is_healthy = 0"
            ).fetchone()["cnt"]
            healthy_crops = conn.execute(
                "SELECT COUNT(*) AS cnt FROM detections WHERE is_healthy = 1"
            ).fetchone()["cnt"]
            active_tasks = conn.execute(
                "SELECT COUNT(*) AS cnt FROM robot_tasks WHERE status = 'ACTIVE'"
            ).fetchone()["cnt"]

        disease_rows = conn.execute(
            f"""
            SELECT disease_name, COUNT(*) AS count
            FROM detections{where_clause}
            GROUP BY disease_name
            ORDER BY count DESC
            """,
            params,
        ).fetchall()

        crop_rows = conn.execute(
            f"""
            SELECT crop_name, COUNT(*) AS count
            FROM detections{where_clause}
            GROUP BY crop_name
            ORDER BY count DESC
            """,
            params,
        ).fetchall()

    return {
        "total_crops_scanned": total_scanned,
        "diseases_detected": diseases_detected,
        "healthy_crops": healthy_crops,
        "active_robot_tasks": active_tasks,
        "disease_distribution": [
            {"name": r["disease_name"], "count": r["count"]} for r in disease_rows
        ],
        "crop_distribution": [
            {"name": r["crop_name"], "count": r["count"]} for r in crop_rows
        ],
    }
