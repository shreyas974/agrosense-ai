"""Application settings and connection status routes with RBAC authorization."""

from fastapi import APIRouter, Depends

from app.ai.predictor import predictor_registry
from app.ai.quantum_model import QISKIT_AVAILABLE
from app.auth.firebase_auth import (
    AuthenticatedUser,
    get_current_user,
    require_roles,
)
from app.config import (
    AUTH_REQUIRED,
    MQTT_BROKER_URL,
    ROBOT_STEP_INTERVAL_SEC,
    ROBOT_TRANSPORT_MODE,
    ROS2_DOMAIN_ID,
)
from app.firebase_client import is_firebase_configured
from app.models.db_models import (
    active_storage_backend,
    check_datastore_health,
    get_app_setting,
    set_app_setting,
)
from app.schemas.api_schemas import SettingsResponse, SettingsUpdateRequest

router = APIRouter(prefix="/api", tags=["Settings"])


def _build_settings_response() -> SettingsResponse:
    active_model = get_app_setting("active_ai_model", "hybrid")
    step_interval = float(
        get_app_setting("robot_step_interval_sec", str(ROBOT_STEP_INTERVAL_SEC))
    )
    return SettingsResponse(
        active_ai_model=active_model,
        available_models=predictor_registry.list_models(),
        robot_step_interval_sec=step_interval,
        robot_transport_mode=ROBOT_TRANSPORT_MODE,
        mqtt_broker_url=MQTT_BROKER_URL,
        ros2_domain_id=ROS2_DOMAIN_ID,
        backend_connected=check_datastore_health(),
        storage_backend=active_storage_backend(),
        auth_required=AUTH_REQUIRED,
        firebase_configured=is_firebase_configured(),
        robot_connected=True,
        qiskit_available=QISKIT_AVAILABLE,
    )


@router.get("/settings", response_model=SettingsResponse)
def get_settings(
    _user: AuthenticatedUser = Depends(get_current_user),
) -> SettingsResponse:
    return _build_settings_response()


@router.post("/settings", response_model=SettingsResponse)
def update_settings(
    payload: SettingsUpdateRequest,
    _user: AuthenticatedUser = Depends(require_roles("operator", "admin")),
) -> SettingsResponse:
    if payload.active_ai_model is not None:
        set_app_setting("active_ai_model", payload.active_ai_model)
    if payload.robot_step_interval_sec is not None:
        set_app_setting("robot_step_interval_sec", str(payload.robot_step_interval_sec))
    return _build_settings_response()
