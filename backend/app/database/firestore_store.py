"""Cloud Firestore persistence store for SmartFarm AI (serverless-safe)."""

import re
from typing import Any, Dict, List, Optional

from app.database.db import (
    ADVISORY_DISCLAIMER,
    SEED_CROPS,
    SEED_DISEASES,
    utc_now_iso,
)
from app.firebase_client import get_firestore_client

try:
    from google.cloud import firestore as gc_firestore
except Exception:
    gc_firestore = None


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.strip().lower()).strip("-")


class FirestoreStore:
    """Cloud Firestore data access layer mirroring all SmartFarm AI domain tables."""

    def __init__(self) -> None:
        self._seeded = False

    def _db(self):
        client = get_firestore_client()
        if client is None:
            raise RuntimeError("Cloud Firestore client is not configured or initialized.")
        return client

    def ensure_seeded(self) -> None:
        if self._seeded:
            return
        db = self._db()

        # Idempotent seeding using deterministic document IDs
        for crop in SEED_CROPS:
            doc_ref = db.collection("crops").document(_slug(crop["name"]))
            if not doc_ref.get().exists:
                doc_ref.set(crop)

        for disease in SEED_DISEASES:
            doc_id = f"{_slug(disease['crop_name'])}__{_slug(disease['disease_name'])}"
            doc_ref = db.collection("diseases").document(doc_id)
            if not doc_ref.get().exists:
                doc_ref.set(disease)

        settings_col = db.collection("app_settings")
        if not settings_col.document("active_ai_model").get().exists:
            settings_col.document("active_ai_model").set({"value": "hybrid"})
        if not settings_col.document("robot_step_interval_sec").get().exists:
            settings_col.document("robot_step_interval_sec").set({"value": "2.0"})

        self._seeded = True

    def check_health(self) -> bool:
        try:
            db = self._db()
            list(db.collection("app_settings").limit(1).stream())
            return True
        except Exception:
            return False

    def get_setting(self, key: str, default: str) -> str:
        self.ensure_seeded()
        doc = self._db().collection("app_settings").document(key).get()
        if doc.exists:
            data = doc.to_dict() or {}
            return str(data.get("value", default))
        return default

    def set_setting(self, key: str, value: str) -> None:
        self.ensure_seeded()
        self._db().collection("app_settings").document(key).set(
            {"value": str(value), "updated_at": utc_now_iso()}, merge=True
        )

    def save_detection(
        self,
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
        self.ensure_seeded()
        created_at = utc_now_iso()
        doc_ref = self._db().collection("detections").document()
        payload = {
            "id": doc_ref.id,
            "filename": filename,
            "crop_name": crop_name,
            "disease_name": disease_name,
            "is_healthy": bool(is_healthy),
            "confidence": float(confidence),
            "severity": severity,
            "field_zone": field_zone,
            "model_used": model_used,
            "is_demo_predictor": bool(is_demo_predictor),
            "features_summary": features_summary,
            "user_id": user_id,
            "user_email": user_email,
            "image_url": image_url,
            "storage_path": storage_path,
            "storage_provider": storage_provider,
            "created_at": created_at,
        }
        doc_ref.set(payload)
        return payload

    def get_detection_by_id(self, detection_id: Any) -> Optional[Dict[str, Any]]:
        self.ensure_seeded()
        doc = self._db().collection("detections").document(str(detection_id)).get()
        if not doc.exists:
            return None
        data = doc.to_dict() or {}
        data.setdefault("id", doc.id)
        return data

    def list_detections(
        self, limit: int = 50, user_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        self.ensure_seeded()
        col = self._db().collection("detections")
        if user_id:
            query = col.where("user_id", "==", user_id)
            docs = list(query.stream())
            items = [self._doc_with_id(d) for d in docs]
            items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
            return items[:limit]

        direction = gc_firestore.Query.DESCENDING if gc_firestore else "DESCENDING"
        docs = col.order_by("created_at", direction=direction).limit(limit).stream()
        return [self._doc_with_id(d) for d in docs]

    def lookup_disease_info(
        self, disease_name: str, crop_name: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        self.ensure_seeded()
        docs = [self._doc_with_id(d) for d in self._db().collection("diseases").stream()]
        d_target = disease_name.strip().lower()
        c_target = crop_name.strip().lower() if crop_name else None

        if c_target:
            for item in docs:
                if (
                    item.get("disease_name", "").lower() == d_target
                    and item.get("crop_name", "").lower() == c_target
                ):
                    return item

        for item in docs:
            if item.get("disease_name", "").lower() == d_target:
                return item

        for item in docs:
            if d_target in item.get("disease_name", "").lower():
                return item
        return None

    def save_treatment_recommendation(
        self,
        detection_id: Optional[Any],
        crop_name: str,
        disease_name: str,
        severity: str,
        treatment_category: str,
        workflow_steps: List[str],
        checklist: List[str],
        user_id: Optional[str] = None,
    ) -> str:
        self.ensure_seeded()
        created_at = utc_now_iso()
        doc_ref = self._db().collection("treatment_recommendations").document()
        doc_ref.set(
            {
                "id": doc_ref.id,
                "detection_id": str(detection_id) if detection_id is not None else None,
                "crop_name": crop_name,
                "disease_name": disease_name,
                "severity": severity,
                "treatment_category": treatment_category,
                "workflow_steps": workflow_steps,
                "checklist": checklist,
                "disclaimer": ADVISORY_DISCLAIMER,
                "user_id": user_id,
                "created_at": created_at,
            }
        )
        return doc_ref.id

    def list_treatment_recommendations(
        self, limit: int = 50, user_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        self.ensure_seeded()
        col = self._db().collection("treatment_recommendations")
        if user_id:
            docs = list(col.where("user_id", "==", user_id).stream())
            items = [self._doc_with_id(d) for d in docs]
            items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
            return items[:limit]

        direction = gc_firestore.Query.DESCENDING if gc_firestore else "DESCENDING"
        docs = col.order_by("created_at", direction=direction).limit(limit).stream()
        return [self._doc_with_id(d) for d in docs]

    def list_crops(self) -> List[Dict[str, Any]]:
        self.ensure_seeded()
        items = [self._doc_with_id(d) for d in self._db().collection("crops").stream()]
        items.sort(key=lambda x: x.get("name", ""))
        return items

    def create_robot_task(
        self,
        detection_id: Optional[Any],
        crop_name: str,
        disease_name: str,
        field_zone: str,
        current_state: str,
        checklist: List[Dict[str, Any]],
        state_history: List[Dict[str, Any]],
        notes: Optional[str] = None,
        user_id: Optional[str] = None,
    ) -> str:
        self.ensure_seeded()
        now = utc_now_iso()
        doc_ref = self._db().collection("robot_tasks").document()
        doc_ref.set(
            {
                "id": doc_ref.id,
                "detection_id": str(detection_id) if detection_id is not None else None,
                "crop_name": crop_name,
                "disease_name": disease_name,
                "field_zone": field_zone,
                "current_state": current_state,
                "status": "ACTIVE",
                "manual_authorized": False,
                "emergency_stopped": False,
                "checklist": checklist,
                "state_history": state_history,
                "notes": notes,
                "user_id": user_id,
                "authorized_by_uid": None,
                "created_at": now,
                "updated_at": now,
                "completed_at": None,
            }
        )
        return doc_ref.id

    def update_robot_task(
        self,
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
        self.ensure_seeded()
        now = utc_now_iso()
        update_data: Dict[str, Any] = {
            "current_state": current_state,
            "status": status,
            "manual_authorized": bool(manual_authorized),
            "emergency_stopped": bool(emergency_stopped),
            "checklist": checklist,
            "state_history": state_history,
            "updated_at": now,
        }
        if notes is not None:
            update_data["notes"] = notes
        if completed:
            update_data["completed_at"] = now
        if authorized_by_uid is not None:
            update_data["authorized_by_uid"] = authorized_by_uid

        self._db().collection("robot_tasks").document(str(task_id)).set(
            update_data, merge=True
        )

    def list_robot_tasks(
        self, limit: int = 50, user_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        self.ensure_seeded()
        col = self._db().collection("robot_tasks")
        if user_id:
            docs = list(col.where("user_id", "==", user_id).stream())
            items = [self._doc_with_id(d) for d in docs]
            items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
            return items[:limit]

        direction = gc_firestore.Query.DESCENDING if gc_firestore else "DESCENDING"
        docs = col.order_by("created_at", direction=direction).limit(limit).stream()
        return [self._doc_with_id(d) for d in docs]

    def get_robot_state(self, robot_id: str) -> Optional[Dict[str, Any]]:
        self.ensure_seeded()
        doc = self._db().collection("robot_state").document(robot_id).get()
        if not doc.exists:
            return None
        return doc.to_dict()

    def save_robot_state(self, robot_id: str, state_doc: Dict[str, Any]) -> None:
        self.ensure_seeded()
        self._db().collection("robot_state").document(robot_id).set(state_doc)

    def get_dashboard_metrics(self, user_id: Optional[str] = None) -> Dict[str, Any]:
        detections = self.list_detections(limit=500, user_id=user_id)
        tasks = self.list_robot_tasks(limit=200, user_id=user_id)

        total_scanned = len(detections)
        diseases_detected = sum(1 for d in detections if not d.get("is_healthy", False))
        healthy_crops = sum(1 for d in detections if d.get("is_healthy", False))
        active_tasks = sum(1 for t in tasks if t.get("status") == "ACTIVE")

        disease_counts: Dict[str, int] = {}
        crop_counts: Dict[str, int] = {}
        for d in detections:
            dn = d.get("disease_name", "Unknown")
            cn = d.get("crop_name", "Unknown")
            disease_counts[dn] = disease_counts.get(dn, 0) + 1
            crop_counts[cn] = crop_counts.get(cn, 0) + 1

        return {
            "total_crops_scanned": total_scanned,
            "diseases_detected": diseases_detected,
            "healthy_crops": healthy_crops,
            "active_robot_tasks": active_tasks,
            "disease_distribution": [
                {"name": k, "count": v}
                for k, v in sorted(disease_counts.items(), key=lambda x: -x[1])
            ],
            "crop_distribution": [
                {"name": k, "count": v}
                for k, v in sorted(crop_counts.items(), key=lambda x: -x[1])
            ],
        }

    @staticmethod
    def _doc_with_id(doc: Any) -> Dict[str, Any]:
        data = doc.to_dict() or {}
        data.setdefault("id", doc.id)
        return data


firestore_store = FirestoreStore()
