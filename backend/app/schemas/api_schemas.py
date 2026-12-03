"""Pydantic request and response schemas for SmartFarm AI (Firebase + Vercel ready)."""

from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field


EntityId = Union[int, str]
ModelType = Literal["classical", "quantum", "hybrid"]
RobotCommandType = Literal[
    "authorize_treatment",
    "emergency_stop",
    "reset",
    "pause",
    "resume",
    "step",
]


class UserProfileResponse(BaseModel):
    uid: str
    email: str = ""
    name: str = ""
    role: str
    email_verified: bool
    auth_mode: str


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    database_status: str
    storage_backend: str
    auth_required: bool
    firebase: Dict[str, Any]
    serverless_mode: bool
    active_ai_model: str
    available_models: List[str]
    qiskit_available: bool
    robot_state: str
    robot_mode: str
    timestamp: str


class FeatureSummary(BaseModel):
    greenness_index: float
    chlorosis_ratio: float
    necrotic_spot_ratio: float
    rust_hue_ratio: float
    mildew_white_ratio: float
    edge_density: float
    image_width: int
    image_height: int


class DetectionResponse(BaseModel):
    detection_id: EntityId
    filename: str
    crop_name: str
    disease_name: str
    is_healthy: bool
    confidence: float = Field(..., ge=0.0, le=100.0)
    severity: str
    field_zone: str
    model_used: str
    model_label: str
    is_demo_predictor: bool
    model_note: str
    class_probabilities: Dict[str, float]
    features_summary: FeatureSummary
    user_id: Optional[str] = None
    image_url: Optional[str] = None
    storage_path: Optional[str] = None
    storage_provider: str = "none"
    created_at: str


class TreatmentRequest(BaseModel):
    disease_name: str = Field(..., min_length=1, max_length=120)
    crop_name: Optional[str] = Field(default=None, max_length=120)
    detection_id: Optional[EntityId] = None
    severity: Optional[str] = Field(default="Moderate", max_length=40)


class TreatmentResponse(BaseModel):
    recommendation_id: Optional[EntityId] = None
    crop_name: str
    disease_name: str
    pathogen_type: str
    severity: str
    urgency: str
    treatment_category: str
    summary: str
    workflow_steps: List[str]
    treatment_checklist: List[str]
    safety_notes: List[str]
    disclaimer: str
    source_reference: str
    requires_manual_authorization: bool


class RobotStartRequest(BaseModel):
    detection_id: Optional[EntityId] = None
    crop_name: Optional[str] = Field(default=None, max_length=120)
    disease_name: Optional[str] = Field(default=None, max_length=120)
    field_zone: str = Field(default="Field Zone A", min_length=1, max_length=80)
    treatment_summary: Optional[str] = Field(default=None, max_length=500)
    treatment_checklist: Optional[List[str]] = None
    auto_advance: bool = True


class RobotCommandRequest(BaseModel):
    command: RobotCommandType
    reason: Optional[str] = Field(default=None, max_length=300)


class ChecklistItem(BaseModel):
    item: str
    completed: bool


class RobotStatusResponse(BaseModel):
    robot_id: str
    state: str
    previous_state: Optional[str] = None
    state_index: int
    total_states: int
    progress_percent: int
    location: str
    coordinates: Dict[str, float]
    battery_percent: float
    tank_level_percent: float
    current_task_id: Optional[EntityId] = None
    crop_name: Optional[str] = None
    disease_name: Optional[str] = None
    field_zone: Optional[str] = None
    treatment_checklist: List[ChecklistItem]
    awaiting_manual_authorization: bool
    manual_authorized: bool
    emergency_stopped: bool
    paused: bool
    auto_advance: bool = True
    started_by_uid: Optional[str] = None
    authorized_by_uid: Optional[str] = None
    status_message: str
    transport_protocol: str
    last_published_topic: Optional[str] = None
    last_updated: str
    state_history: List[Dict[str, Any]]


class RobotJobRecord(BaseModel):
    id: EntityId
    detection_id: Optional[EntityId] = None
    crop_name: str
    disease_name: str
    field_zone: str
    current_state: str
    status: str
    manual_authorized: bool
    emergency_stopped: bool
    checklist: List[ChecklistItem]
    notes: Optional[str] = None
    user_id: Optional[str] = None
    authorized_by_uid: Optional[str] = None
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None


class SettingsUpdateRequest(BaseModel):
    active_ai_model: Optional[ModelType] = None
    robot_step_interval_sec: Optional[float] = Field(default=None, ge=0.5, le=10.0)


class SettingsResponse(BaseModel):
    active_ai_model: str
    available_models: List[Dict[str, Any]]
    robot_step_interval_sec: float
    robot_transport_mode: str
    mqtt_broker_url: str
    ros2_domain_id: int
    backend_connected: bool
    storage_backend: str
    auth_required: bool
    firebase_configured: bool
    robot_connected: bool
    qiskit_available: bool
