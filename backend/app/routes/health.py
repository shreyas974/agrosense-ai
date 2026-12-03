"""Health check and Firebase/datastore connectivity route."""

from fastapi import APIRouter

from app.ai.quantum_model import QISKIT_AVAILABLE
from app.config import (
    APP_NAME,
    APP_VERSION,
    AUTH_REQUIRED,
    IS_SERVERLESS,
    ROBOT_TRANSPORT_MODE,
)
from app.database.db import utc_now_iso
from app.firebase_client import check_firebase_connections
from app.models.db_models import (
    active_storage_backend,
    check_datastore_health,
    get_app_setting,
)
from app.robot.state_machine import robot_controller
from app.schemas.api_schemas import HealthResponse

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    db_ok = check_datastore_health()
    backend = active_storage_backend()
    firebase_diag = check_firebase_connections()
    robot_status = robot_controller.get_status()

    return HealthResponse(
        status="ok" if db_ok else "degraded",
        app_name=APP_NAME,
        version=APP_VERSION,
        database_status="connected" if db_ok else "error",
        storage_backend=backend,
        auth_required=AUTH_REQUIRED,
        firebase=firebase_diag,
        serverless_mode=IS_SERVERLESS,
        active_ai_model=get_app_setting("active_ai_model", "hybrid"),
        available_models=["classical", "quantum", "hybrid"],
        qiskit_available=QISKIT_AVAILABLE,
        robot_state=robot_status["state"],
        robot_mode=ROBOT_TRANSPORT_MODE,
        timestamp=utc_now_iso(),
    )
