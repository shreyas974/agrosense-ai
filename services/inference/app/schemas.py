"""Versioned Pydantic schemas for the AgroSense FastAPI inference & Kanmani API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


SCHEMA_VERSION = "1.0"

KanmaniLang = Literal["en", "kn", "both"]
KanmaniVoice = Literal["FEMALE", "MALE"]
KanmaniStage = Literal[
    "STAGE_1_FIELD_SCAN",
    "STAGE_2_DISEASE_DETECTION",
    "STAGE_3_RETURN_TO_CAMP",
    "STAGE_4_MEDICINE_PREPARATION",
    "STAGE_5_DEPLOY_TO_TARGET",
    "MISSION_COMPLETE",
    "EMERGENCY_STOP",
]
AgreementStatus = Literal["agree", "discrepancy", "uncertain"]


class ModelBranchPrediction(BaseModel):
    modelVersion: str
    architecture: str
    predictedClass: str
    displayNameEn: str
    displayNameKn: str
    confidence: float = Field(ge=0.0, le=1.0)
    scoreCalibration: Literal["uncalibrated", "calibrated"] = "uncalibrated"
    probabilities: dict[str, float]
    latencyMs: float = Field(ge=0.0)


class ImageQualityMetrics(BaseModel):
    width: int
    height: int
    rgbStd: float
    sharpnessScore: float
    passed: bool
    reason: str | None = None


class KanmaniActionBlock(BaseModel):
    state: KanmaniStage
    voice: KanmaniVoice
    lang: Literal["en", "kn"]
    disease: str
    action: str


class KanmaniReportResponse(BaseModel):
    schemaVersion: str = SCHEMA_VERSION
    stage: KanmaniStage
    lang: KanmaniLang
    voice: KanmaniVoice
    persona: str
    displayText: str
    spokenText: str
    spokenLangCode: Literal["en-IN", "kn-IN"]
    actionBlock: KanmaniActionBlock
    simulatedDisclaimer: str


class PredictJsonRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemaVersion: str = SCHEMA_VERSION
    requestId: str | None = None
    observationId: str = Field(min_length=1, max_length=128)
    plantId: str = Field(default="T-01", min_length=1, max_length=64)
    sampleId: str | None = Field(default=None, max_length=64)
    imageBase64: str | None = None
    lang: KanmaniLang = "en"
    voice: KanmaniVoice = "FEMALE"


class PredictResponse(BaseModel):
    schemaVersion: str = SCHEMA_VERSION
    requestId: str
    observationId: str
    plantId: str
    sampleId: str | None = None
    cropSpecies: str = "Tomato"
    modelMode: Literal["trained-plantvillage", "fixture-unavailable"]
    modelVersion: str
    predictedClass: str
    displayNameEn: str
    displayNameKn: str
    confidence: float = Field(ge=0.0, le=1.0)
    scoreCalibration: Literal["uncalibrated", "calibrated"] = "uncalibrated"
    agreement: AgreementStatus
    uncertaintyReason: str | None = None
    classical: ModelBranchPrediction
    quantum: ModelBranchPrediction
    imageQuality: ImageQualityMetrics
    limitations: list[str]
    provenance: str
    latencyMs: float = Field(ge=0.0)
    kanmani: KanmaniReportResponse


class Coordinates(BaseModel):
    x: float
    y: float
    z: float = 0.0


class KanmaniReportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemaVersion: str = SCHEMA_VERSION
    stage: KanmaniStage
    lang: KanmaniLang = "en"
    voice: KanmaniVoice = "FEMALE"
    plantId: str | None = None
    cropSpecies: str | None = "Tomato"
    sampleId: str | None = None
    coordinates: Coordinates | None = None
    moistureIndex: float | None = Field(default=None, ge=0.0, le=1.0)
    predictedClass: str | None = None
    classicalClass: str | None = None
    classicalConfidence: float | None = Field(default=None, ge=0.0, le=1.0)
    classicalLatencyMs: float | None = Field(default=None, ge=0.0)
    quantumClass: str | None = None
    quantumConfidence: float | None = Field(default=None, ge=0.0, le=1.0)
    quantumLatencyMs: float | None = Field(default=None, ge=0.0)
    agreement: AgreementStatus | None = None
    confirmationGranted: bool = False
    mixProgressPct: float | None = Field(default=None, ge=0.0, le=100.0)
    dispenseProgressPct: float | None = Field(default=None, ge=0.0, le=100.0)


class KanmaniAudioRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemaVersion: str = SCHEMA_VERSION
    text: str = Field(min_length=1, max_length=1200)
    lang: KanmaniLang = "en"
    voice: KanmaniVoice = "FEMALE"


class HealthResponse(BaseModel):
    schemaVersion: str = SCHEMA_VERSION
    status: Literal["ok", "degraded"]
    modelMode: Literal["trained-plantvillage", "fixture-unavailable"]
    device: str
    classicalModelVersion: str | None
    quantumModelVersion: str | None
    classes: list[str]
    testCatalogCount: int
    provenance: str
    limitations: list[str]

