"""
Serverless-Safe Autonomous Agricultural Robot State Machine.

Persists every state transition in Cloud Firestore (or SQLite fallback) so
robot task states survive Vercel serverless cold starts and multi-instance
execution, while preserving all 11 states, safety interlocks, and emergency stop.
"""

from datetime import datetime, timezone
import threading
import time
from typing import Any, Dict, List, Optional

from app.config import (
    IS_SERVERLESS,
    MQTT_BROKER_URL,
    ROBOT_STEP_INTERVAL_SEC,
    ROBOT_TRANSPORT_MODE,
    ROS2_DOMAIN_ID,
)
from app.database.db import utc_now_iso
from app.models.db_models import (
    create_robot_task,
    get_app_setting,
    get_persisted_robot_state,
    save_persisted_robot_state,
    update_robot_task,
)


ROBOT_STATES = [
    "IDLE",
    "DISEASE_DETECTED",
    "RETURNING_TO_BASE",
    "ARRIVED_AT_BASE",
    "PREPARING_TREATMENT",
    "TREATMENT_READY",
    "RETURNING_TO_FIELD",
    "ARRIVED_AT_FIELD",
    "TREATMENT_IN_PROGRESS",
    "COMPLETED",
    "ERROR",
]

BASE_COORDS = {"x": 16.0, "y": 80.0}

FIELD_ZONE_COORDS: Dict[str, Dict[str, float]] = {
    "Field Zone A": {"x": 82.0, "y": 24.0},
    "Field Zone B": {"x": 84.0, "y": 54.0},
    "Field Zone C": {"x": 58.0, "y": 20.0},
    "Orchard Block 1": {"x": 76.0, "y": 32.0},
    "Paddy Plot 2": {"x": 68.0, "y": 46.0},
}


def _parse_iso(ts: Optional[str]) -> float:
    if not ts:
        return time.time()
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp()
    except Exception:
        return time.time()


class TelemetryTransportAdapter:
    """ROS2 / MQTT integration-ready telemetry publisher."""

    def __init__(self) -> None:
        self.mode = ROBOT_TRANSPORT_MODE
        self.mqtt_broker_url = MQTT_BROKER_URL
        self.ros2_domain_id = ROS2_DOMAIN_ID
        self.last_topic: Optional[str] = None
        self.last_payload: Optional[Dict[str, Any]] = None

    def publish_state(
        self, robot_id: str, state: str, location: str, coords: Dict[str, float]
    ) -> str:
        topic = f"smartfarm/robots/{robot_id}/telemetry"
        self.last_topic = topic
        self.last_payload = {
            "robot_id": robot_id,
            "ros2_topic": f"/smartfarm/{robot_id}/state",
            "ros2_domain_id": self.ros2_domain_id,
            "mqtt_broker": self.mqtt_broker_url,
            "state": state,
            "location": location,
            "coordinates": coords,
            "timestamp": utc_now_iso(),
        }
        return topic


class AutonomousRobotController:
    """Persistent, serverless-safe 11-state agricultural robot controller."""

    def __init__(self, robot_id: str = "AGRI-ROVER-01") -> None:
        self.robot_id = robot_id
        self._lock = threading.RLock()
        self.transport = TelemetryTransportAdapter()
        self._stop_event = threading.Event()
        self._worker_thread: Optional[threading.Thread] = None

        if not IS_SERVERLESS:
            self._worker_thread = threading.Thread(
                target=self._simulation_loop,
                name="SmartFarmRobotSim",
                daemon=True,
            )
            self._worker_thread.start()

    def _default_state_doc(self) -> Dict[str, Any]:
        now = utc_now_iso()
        return {
            "robot_id": self.robot_id,
            "state": "IDLE",
            "previous_state": None,
            "location": "Robot Base Camp",
            "coordinates": dict(BASE_COORDS),
            "battery_percent": 96.0,
            "tank_level_percent": 92.0,
            "current_task_id": None,
            "detection_id": None,
            "crop_name": None,
            "disease_name": None,
            "field_zone": None,
            "treatment_checklist": [],
            "awaiting_manual_authorization": False,
            "manual_authorized": False,
            "emergency_stopped": False,
            "paused": False,
            "auto_advance": True,
            "started_by_uid": None,
            "authorized_by_uid": None,
            "status_message": "Rover idle at Base Camp. Ready for field inspection or disease task.",
            "last_published_topic": f"smartfarm/robots/{self.robot_id}/telemetry",
            "last_updated": now,
            "state_entered_at": now,
            "state_history": [
                {
                    "state": "IDLE",
                    "location": "Robot Base Camp",
                    "message": "System initialized at Robot Base Camp.",
                    "timestamp": now,
                }
            ],
        }

    def _load_state_locked(self) -> Dict[str, Any]:
        try:
            doc = get_persisted_robot_state(self.robot_id)
            if doc:
                return doc
        except Exception:
            pass
        doc = self._default_state_doc()
        try:
            save_persisted_robot_state(self.robot_id, doc)
        except Exception:
            pass
        return doc

    def _save_state_locked(self, doc: Dict[str, Any]) -> None:
        save_persisted_robot_state(self.robot_id, doc)

    def _get_field_coords(self, field_zone: Optional[str]) -> Dict[str, float]:
        if field_zone and field_zone in FIELD_ZONE_COORDS:
            return dict(FIELD_ZONE_COORDS[field_zone])
        return dict(FIELD_ZONE_COORDS["Field Zone A"])

    def _get_step_interval(self) -> float:
        try:
            val = float(
                get_app_setting("robot_step_interval_sec", str(ROBOT_STEP_INTERVAL_SEC))
            )
            return max(0.5, min(val, 10.0))
        except Exception:
            return ROBOT_STEP_INTERVAL_SEC

    def _transition_locked(
        self,
        doc: Dict[str, Any],
        new_state: str,
        location: str,
        coords: Dict[str, float],
        message: str,
        task_status: str = "ACTIVE",
        completed: bool = False,
        authorized_by_uid: Optional[str] = None,
    ) -> None:
        now = utc_now_iso()
        doc["previous_state"] = doc.get("state")
        doc["state"] = new_state
        doc["location"] = location
        doc["coordinates"] = {"x": round(coords["x"], 1), "y": round(coords["y"], 1)}
        doc["status_message"] = message
        doc["last_updated"] = now
        doc["state_entered_at"] = now

        history = list(doc.get("state_history") or [])
        history.append(
            {
                "state": new_state,
                "location": location,
                "message": message,
                "timestamp": now,
            }
        )
        doc["state_history"] = history
        doc["last_published_topic"] = self.transport.publish_state(
            self.robot_id, new_state, location, doc["coordinates"]
        )

        self._save_state_locked(doc)

        task_id = doc.get("current_task_id")
        if task_id is not None:
            update_robot_task(
                task_id=task_id,
                current_state=new_state,
                status=task_status,
                manual_authorized=bool(doc.get("manual_authorized", False)),
                emergency_stopped=bool(doc.get("emergency_stopped", False)),
                checklist=doc.get("treatment_checklist") or [],
                state_history=history,
                notes=message,
                completed=completed,
                authorized_by_uid=authorized_by_uid or doc.get("authorized_by_uid"),
            )

    def _advance_one_step_locked(self, doc: Dict[str, Any]) -> bool:
        if doc.get("emergency_stopped") or doc.get("paused"):
            return False

        state = doc.get("state")
        field_zone = doc.get("field_zone") or "Field Zone A"
        crop_name = doc.get("crop_name")
        disease_name = doc.get("disease_name")
        field_coords = self._get_field_coords(field_zone)
        mid_coords = {
            "x": (BASE_COORDS["x"] + field_coords["x"]) / 2.0,
            "y": (BASE_COORDS["y"] + field_coords["y"]) / 2.0,
        }

        if state == "DISEASE_DETECTED":
            doc["battery_percent"] = max(
                15.0, round(float(doc.get("battery_percent", 96.0)) - 0.5, 1)
            )
            self._transition_locked(
                doc,
                "RETURNING_TO_BASE",
                "Transit Corridor -> Base Camp",
                mid_coords,
                f"Returning from {field_zone} to Robot Base Camp for treatment prep.",
            )
            return True

        if state == "RETURNING_TO_BASE":
            doc["battery_percent"] = max(
                15.0, round(float(doc.get("battery_percent", 96.0)) - 0.6, 1)
            )
            self._transition_locked(
                doc,
                "ARRIVED_AT_BASE",
                "Robot Base Camp",
                BASE_COORDS,
                "Arrived at Robot Base Camp. Identifying required IPM treatment materials.",
            )
            return True

        if state == "ARRIVED_AT_BASE":
            checklist = doc.get("treatment_checklist") or []
            half = max(1, len(checklist) // 2) if checklist else 0
            for idx in range(half):
                checklist[idx]["completed"] = True
            doc["treatment_checklist"] = checklist
            self._transition_locked(
                doc,
                "PREPARING_TREATMENT",
                "Robot Base Camp (Prep Bay)",
                BASE_COORDS,
                f"Preparing treatment checklist for {crop_name} ({disease_name}).",
            )
            return True

        if state == "PREPARING_TREATMENT":
            checklist = doc.get("treatment_checklist") or []
            for item in checklist:
                item["completed"] = True
            doc["treatment_checklist"] = checklist
            self._transition_locked(
                doc,
                "TREATMENT_READY",
                "Robot Base Camp (Staging)",
                BASE_COORDS,
                "Treatment checklist complete and verified. Ready to return to field.",
            )
            return True

        if state == "TREATMENT_READY":
            doc["battery_percent"] = max(
                15.0, round(float(doc.get("battery_percent", 96.0)) - 0.6, 1)
            )
            self._transition_locked(
                doc,
                "RETURNING_TO_FIELD",
                f"Transit Corridor -> {field_zone}",
                mid_coords,
                f"Navigating autonomously back to {field_zone}.",
            )
            return True

        if state == "RETURNING_TO_FIELD":
            doc["battery_percent"] = max(
                15.0, round(float(doc.get("battery_percent", 96.0)) - 0.5, 1)
            )
            doc["awaiting_manual_authorization"] = True
            self._transition_locked(
                doc,
                "ARRIVED_AT_FIELD",
                field_zone,
                field_coords,
                (
                    f"Arrived at {field_zone}. Safety interlock engaged: "
                    "awaiting manual operator authorization before treatment."
                ),
            )
            return True

        if state == "ARRIVED_AT_FIELD":
            if not doc.get("manual_authorized"):
                return False
            doc["awaiting_manual_authorization"] = False
            self._transition_locked(
                doc,
                "TREATMENT_IN_PROGRESS",
                field_zone,
                field_coords,
                f"Manual authorization confirmed. Executing targeted treatment workflow in {field_zone}.",
            )
            return True

        if state == "TREATMENT_IN_PROGRESS":
            doc["tank_level_percent"] = max(
                10.0, round(float(doc.get("tank_level_percent", 92.0)) - 6.0, 1)
            )
            doc["battery_percent"] = max(
                15.0, round(float(doc.get("battery_percent", 96.0)) - 0.8, 1)
            )
            self._transition_locked(
                doc,
                "COMPLETED",
                field_zone,
                field_coords,
                f"Treatment workflow completed for {crop_name} ({disease_name}) at {field_zone}.",
                task_status="COMPLETED",
                completed=True,
            )
            return True

        return False

    def _sync_elapsed_transitions_locked(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        """
        Deterministically advance any elapsed states based on persisted timestamps.
        This guarantees progression across Vercel serverless invocations without threads.
        """
        if not doc.get("auto_advance", True):
            return doc
        if doc.get("paused") or doc.get("emergency_stopped"):
            return doc
        if doc.get("state") in {"IDLE", "COMPLETED", "ERROR"}:
            return doc

        interval = self._get_step_interval()
        entered_at = _parse_iso(doc.get("state_entered_at") or doc.get("last_updated"))
        elapsed = max(0.0, time.time() - entered_at)
        steps_due = min(10, int(elapsed // interval))

        for _ in range(steps_due):
            if not self._advance_one_step_locked(doc):
                break
        return doc

    def _simulation_loop(self) -> None:
        while not self._stop_event.is_set():
            interval = self._get_step_interval()
            time.sleep(interval)
            try:
                with self._lock:
                    doc = self._load_state_locked()
                    if doc.get("auto_advance", True) and doc.get("state") not in {
                        "IDLE",
                        "COMPLETED",
                        "ERROR",
                    }:
                        self._advance_one_step_locked(doc)
            except Exception:
                # Avoid crashing background thread during test DB teardown
                pass

    def start_task(
        self,
        crop_name: str,
        disease_name: str,
        field_zone: str = "Field Zone A",
        detection_id: Optional[Any] = None,
        checklist_items: Optional[List[str]] = None,
        auto_advance: bool = True,
        user_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        with self._lock:
            doc = self._load_state_locked()
            doc = self._sync_elapsed_transitions_locked(doc)

            if doc.get("state") not in {"IDLE", "COMPLETED", "ERROR"}:
                raise RuntimeError(
                    f"Robot is currently busy in state '{doc.get('state')}'. "
                    "Wait for completion, emergency stop, or reset first."
                )

            target_zone = field_zone or "Field Zone A"
            default_items = checklist_items or [
                "Sanitize rover end-effector & pruning assembly",
                f"Verify carrier cartridge for {crop_name} ({disease_name}) IPM protocol",
                "Calibrate targeted micro-nozzle pressure",
                f"Lock GPS navigation waypoints for {target_zone}",
                "Confirm operator manual authorization safety interlock",
            ]
            checklist = [{"item": str(text), "completed": False} for text in default_items]
            field_coords = self._get_field_coords(target_zone)
            now = utc_now_iso()
            initial_history = [
                {
                    "state": "DISEASE_DETECTED",
                    "location": target_zone,
                    "message": (
                        f"Task dispatched: {crop_name} - {disease_name} detected at {target_zone}."
                    ),
                    "timestamp": now,
                }
            ]

            task_id = create_robot_task(
                detection_id=detection_id,
                crop_name=crop_name,
                disease_name=disease_name,
                field_zone=target_zone,
                current_state="DISEASE_DETECTED",
                checklist=checklist,
                state_history=initial_history,
                notes=initial_history[0]["message"],
                user_id=user_id,
            )

            doc.update(
                {
                    "previous_state": doc.get("state"),
                    "state": "DISEASE_DETECTED",
                    "location": target_zone,
                    "coordinates": field_coords,
                    "current_task_id": task_id,
                    "detection_id": detection_id,
                    "crop_name": crop_name,
                    "disease_name": disease_name,
                    "field_zone": target_zone,
                    "treatment_checklist": checklist,
                    "awaiting_manual_authorization": False,
                    "manual_authorized": False,
                    "emergency_stopped": False,
                    "paused": False,
                    "auto_advance": auto_advance,
                    "started_by_uid": user_id,
                    "authorized_by_uid": None,
                    "status_message": initial_history[0]["message"],
                    "last_updated": now,
                    "state_entered_at": now,
                    "state_history": initial_history,
                    "last_published_topic": self.transport.publish_state(
                        self.robot_id, "DISEASE_DETECTED", target_zone, field_coords
                    ),
                }
            )
            self._save_state_locked(doc)
            return self._format_status(doc)

    def execute_command(
        self,
        command: str,
        reason: Optional[str] = None,
        actor_uid: Optional[str] = None,
    ) -> Dict[str, Any]:
        with self._lock:
            doc = self._load_state_locked()
            doc = self._sync_elapsed_transitions_locked(doc)
            cmd = command.lower().strip()
            state = doc.get("state")

            if cmd == "emergency_stop":
                doc["emergency_stopped"] = True
                doc["awaiting_manual_authorization"] = False
                doc["paused"] = False
                msg = (
                    f"EMERGENCY STOP triggered: "
                    f"{reason or 'Operator halted actuators immediately.'}"
                )
                self._transition_locked(
                    doc,
                    "ERROR",
                    doc.get("location", "Robot Base Camp"),
                    doc.get("coordinates", dict(BASE_COORDS)),
                    msg,
                    task_status="ERROR",
                    completed=False,
                    authorized_by_uid=actor_uid,
                )
                return self._format_status(doc)

            if cmd == "authorize_treatment":
                if doc.get("emergency_stopped") or state == "ERROR":
                    raise RuntimeError(
                        "Cannot authorize treatment while robot is in ERROR state. Reset first."
                    )
                if state != "ARRIVED_AT_FIELD":
                    raise RuntimeError(
                        f"Manual authorization is only applicable at ARRIVED_AT_FIELD (current state: {state})."
                    )
                doc["manual_authorized"] = True
                doc["awaiting_manual_authorization"] = False
                doc["authorized_by_uid"] = actor_uid
                self._advance_one_step_locked(doc)
                return self._format_status(doc)

            if cmd == "pause":
                if state in {"IDLE", "COMPLETED", "ERROR"}:
                    raise RuntimeError(f"Cannot pause in state {state}.")
                doc["paused"] = True
                doc["status_message"] = f"Robot paused in {state}."
                doc["last_updated"] = utc_now_iso()
                self._save_state_locked(doc)
                return self._format_status(doc)

            if cmd == "resume":
                if state == "ERROR":
                    raise RuntimeError("Cannot resume from ERROR state. Use reset command.")
                now = utc_now_iso()
                doc["paused"] = False
                doc["status_message"] = f"Robot resumed in {state}."
                doc["last_updated"] = now
                doc["state_entered_at"] = now
                self._save_state_locked(doc)
                return self._format_status(doc)

            if cmd == "step":
                if state in {"IDLE", "COMPLETED", "ERROR"}:
                    raise RuntimeError(f"No active transition from {state}.")
                if state == "ARRIVED_AT_FIELD" and not doc.get("manual_authorized"):
                    raise RuntimeError(
                        "Safety interlock active at ARRIVED_AT_FIELD. Send 'authorize_treatment' first."
                    )
                self._advance_one_step_locked(doc)
                return self._format_status(doc)

            if cmd == "reset":
                now = utc_now_iso()
                fresh = self._default_state_doc()
                fresh["previous_state"] = state
                fresh["battery_percent"] = doc.get("battery_percent", 96.0)
                fresh["tank_level_percent"] = doc.get("tank_level_percent", 92.0)
                fresh["status_message"] = "Robot reset and docked at Base Camp (IDLE)."
                fresh["last_updated"] = now
                fresh["state_entered_at"] = now
                fresh["state_history"] = [
                    {
                        "state": "IDLE",
                        "location": "Robot Base Camp",
                        "message": fresh["status_message"],
                        "timestamp": now,
                    }
                ]
                fresh["last_published_topic"] = self.transport.publish_state(
                    self.robot_id, "IDLE", "Robot Base Camp", dict(BASE_COORDS)
                )
                self._save_state_locked(fresh)
                return self._format_status(fresh)

            raise ValueError(f"Unsupported robot command: {command}")

    def get_status(self) -> Dict[str, Any]:
        with self._lock:
            doc = self._load_state_locked()
            doc = self._sync_elapsed_transitions_locked(doc)
            return self._format_status(doc)

    def _format_status(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        ordered_progress_states = [
            "IDLE",
            "DISEASE_DETECTED",
            "RETURNING_TO_BASE",
            "ARRIVED_AT_BASE",
            "PREPARING_TREATMENT",
            "TREATMENT_READY",
            "RETURNING_TO_FIELD",
            "ARRIVED_AT_FIELD",
            "TREATMENT_IN_PROGRESS",
            "COMPLETED",
        ]
        state = doc.get("state", "IDLE")
        if state == "ERROR":
            state_index = 10
            progress = 0
        elif state in ordered_progress_states:
            state_index = ordered_progress_states.index(state)
            progress = int(
                round((state_index / (len(ordered_progress_states) - 1)) * 100)
            )
        else:
            state_index = 0
            progress = 0

        return {
            "robot_id": doc.get("robot_id", self.robot_id),
            "state": state,
            "previous_state": doc.get("previous_state"),
            "state_index": state_index,
            "total_states": len(ROBOT_STATES),
            "progress_percent": progress,
            "location": doc.get("location", "Robot Base Camp"),
            "coordinates": dict(doc.get("coordinates") or BASE_COORDS),
            "battery_percent": float(doc.get("battery_percent", 96.0)),
            "tank_level_percent": float(doc.get("tank_level_percent", 92.0)),
            "current_task_id": doc.get("current_task_id"),
            "crop_name": doc.get("crop_name"),
            "disease_name": doc.get("disease_name"),
            "field_zone": doc.get("field_zone"),
            "treatment_checklist": list(doc.get("treatment_checklist") or []),
            "awaiting_manual_authorization": bool(
                doc.get("awaiting_manual_authorization", False)
            ),
            "manual_authorized": bool(doc.get("manual_authorized", False)),
            "emergency_stopped": bool(doc.get("emergency_stopped", False)),
            "paused": bool(doc.get("paused", False)),
            "auto_advance": bool(doc.get("auto_advance", True)),
            "started_by_uid": doc.get("started_by_uid"),
            "authorized_by_uid": doc.get("authorized_by_uid"),
            "status_message": doc.get("status_message", ""),
            "transport_protocol": self.transport.mode,
            "last_published_topic": doc.get("last_published_topic"),
            "last_updated": doc.get("last_updated", utc_now_iso()),
            "state_history": list(doc.get("state_history") or []),
        }


robot_controller = AutonomousRobotController()
