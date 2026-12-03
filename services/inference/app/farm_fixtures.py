"""Deterministic fixture endpoints for optional tabular Predict tabs
(Crop Suitability, Soil Health, Yield Estimator).

Field Command (/api/fields) and Greenhouse (/api/operations) features were removed
by product scope; real Tomato Leaf Pathology (/api/predict/disease, /v1/predict)
is powered by the primary 4-Qubit PennyLane Entangled Data-Re-Uploading VQC
and Classical Fine-Tuned ResNet18 on deduplicated PlantVillage Tomato images.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field


class ContactInquiryInput(BaseModel):
    scope: str = Field(min_length=2, max_length=64)
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=4, max_length=180)
    organization: str = Field(min_length=2, max_length=160)
    notes: str = Field(default="", max_length=2000)


class CropPredictInput(BaseModel):
    nitrogen: float
    phosphorus: float
    potassium: float
    temperature: float
    humidity: float
    ph: float
    rainfall: float


class SoilPredictInput(BaseModel):
    nitrogen: float
    phosphorus: float
    potassium: float
    ph: float
    organicCarbon: float
    moistureKpa: float
    ec: float


class YieldPredictInput(BaseModel):
    crop: str = "Winter Wheat"
    areaHa: float = Field(gt=0)
    rainfallMm: float = Field(ge=0)
    fertilizerKgHa: float = Field(ge=0)
    avgTempC: float
    irrigationCoveragePct: float = Field(ge=0, le=100)


def _range_score(val: float, bounds: tuple[float, float], scale: float) -> float:
    lo, hi = bounds
    if lo <= val <= hi:
        center = (lo + hi) / 2.0
        half_span = max(1.0, (hi - lo) / 2.0)
        return 100.0 - (abs(val - center) / half_span) * 10.0
    dist = lo - val if val < lo else val - hi
    return max(12.0, 90.0 - (dist / scale) * 100.0)


def create_farm_fixtures_router() -> APIRouter:
    router = APIRouter(prefix="/api", tags=["tabular-fixtures"])
    inquiries: list[dict[str, Any]] = []

    @router.post("/contact")
    def submit_contact_inquiry(payload: ContactInquiryInput) -> dict[str, Any]:
        ref_id = f"KAN-{uuid.uuid4().hex[:6].upper()}"
        received_at = datetime.now(timezone.utc).isoformat()
        record = {
            "referenceId": ref_id,
            "receivedAt": received_at,
            "scope": payload.scope,
            "name": payload.name,
            "organization": payload.organization,
            "mode": "local-in-memory",
        }
        inquiries.append(record)
        return record

    @router.post("/predict/crop")
    def predict_crop_fixture(payload: CropPredictInput) -> dict[str, Any]:
        profiles = [
            {
                "name": "Winter Wheat",
                "n": (70.0, 110.0),
                "p": (35.0, 60.0),
                "k": (35.0, 55.0),
                "temp": (12.0, 24.0),
                "humidity": (45.0, 70.0),
                "ph": (6.0, 7.2),
                "rainfall": (45.0, 110.0),
                "season": "Rabi / Cool Season",
                "waterNeed": "Moderate (450–650 mm)",
            },
            {
                "name": "Hybrid Maize",
                "n": (90.0, 140.0),
                "p": (40.0, 70.0),
                "k": (30.0, 60.0),
                "temp": (20.0, 32.0),
                "humidity": (55.0, 80.0),
                "ph": (5.8, 7.0),
                "rainfall": (60.0, 140.0),
                "season": "Kharif / Warm Season",
                "waterNeed": "High (550–800 mm)",
            },
            {
                "name": "Soybean",
                "n": (25.0, 60.0),
                "p": (45.0, 75.0),
                "k": (40.0, 70.0),
                "temp": (20.0, 30.0),
                "humidity": (55.0, 80.0),
                "ph": (6.0, 6.9),
                "rainfall": (70.0, 150.0),
                "season": "Warm / Nitrogen-Fixing",
                "waterNeed": "Moderate (450–700 mm)",
            },
            {
                "name": "Heirloom Tomato",
                "n": (85.0, 130.0),
                "p": (50.0, 85.0),
                "k": (60.0, 110.0),
                "temp": (18.0, 28.0),
                "humidity": (55.0, 78.0),
                "ph": (6.0, 6.8),
                "rainfall": (50.0, 115.0),
                "season": "Protected / Spring-Summer",
                "waterNeed": "Precision Drip (400–600 mm)",
            },
            {
                "name": "Paddy Rice",
                "n": (80.0, 120.0),
                "p": (35.0, 60.0),
                "k": (35.0, 55.0),
                "temp": (22.0, 34.0),
                "humidity": (75.0, 95.0),
                "ph": (5.5, 6.8),
                "rainfall": (160.0, 280.0),
                "season": "Monsoon / Irrigated",
                "waterNeed": "Very High (1100+ mm)",
            },
        ]

        scored = []
        for p in profiles:
            raw = (
                _range_score(payload.nitrogen, p["n"], 90.0) * 0.16
                + _range_score(payload.phosphorus, p["p"], 60.0) * 0.14
                + _range_score(payload.potassium, p["k"], 70.0) * 0.14
                + _range_score(payload.temperature, p["temp"], 18.0) * 0.16
                + _range_score(payload.humidity, p["humidity"], 45.0) * 0.12
                + _range_score(payload.ph, p["ph"], 2.5) * 0.14
                + _range_score(payload.rainfall, p["rainfall"], 160.0) * 0.14
            )
            scored.append(
                {
                    "crop": p["name"],
                    "confidencePct": round(min(98.6, max(38.0, raw)), 1),
                    "season": p["season"],
                    "waterNeed": p["waterNeed"],
                    "idealPh": f"{p['ph'][0]} – {p['ph'][1]}",
                }
            )
        scored.sort(key=lambda item: item["confidencePct"], reverse=True)
        top = scored[0]
        return {
            "recommendedCrop": top["crop"],
            "confidencePct": top["confidencePct"],
            "season": top["season"],
            "waterNeed": top["waterNeed"],
            "alternatives": scored[1:4],
            "agronomicNotes": [
                f"[Deterministic Fixture] Soil pH ({payload.ph}) compared with {top['crop']} reference window ({top['idealPh']}).",
                "Confirm local cultivar suitability with regional agricultural extension guidance.",
            ],
            "modelVersion": "AgroCrop-Heuristic (Deterministic Fixture)",
            "fixtureMode": True,
        }

    @router.post("/predict/soil")
    def predict_soil_fixture(payload: SoilPredictInput) -> dict[str, Any]:
        ph_s = _range_score(payload.ph, (6.2, 6.9), 2.2)
        n_s = _range_score(payload.nitrogen, (75.0, 120.0), 80.0)
        p_s = _range_score(payload.phosphorus, (40.0, 70.0), 50.0)
        k_s = _range_score(payload.potassium, (40.0, 75.0), 60.0)
        oc_s = _range_score(payload.organicCarbon, (1.2, 2.5), 1.5)
        m_s = _range_score(payload.moistureKpa, (20.0, 38.0), 35.0)
        ec_s = _range_score(payload.ec, (0.4, 1.4), 1.8)

        idx = round(
            ph_s * 0.20 + n_s * 0.16 + p_s * 0.14 + k_s * 0.14 + oc_s * 0.14 + m_s * 0.12 + ec_s * 0.10
        )
        grade = (
            "Prime Fertility (A)"
            if idx >= 82
            else "Balanced (B)"
            if idx >= 65
            else "Remediation Needed (C)"
        )
        return {
            "soilHealthIndex": idx,
            "fertilityGrade": grade,
            "nutrientBalance": {
                "nitrogenScore": round(n_s),
                "phosphorusScore": round(p_s),
                "potassiumScore": round(k_s),
                "phScore": round(ph_s),
            },
            "amendments": [
                (
                    "[Deterministic Fixture] Acidic root-zone indicator (pH < 6.0); verify with certified lab soil test before liming."
                    if payload.ph < 6.0
                    else "[Deterministic Fixture] Soil pH lies inside nominal macro-nutrient uptake window."
                ),
                (
                    "[Deterministic Fixture] Elevated moisture tension (> 45 kPa); review irrigation cadence."
                    if payload.moistureKpa > 45.0
                    else "[Deterministic Fixture] Moisture tension sits inside nominal root-zone range."
                ),
            ],
            "modelVersion": "AgroSoil-Heuristic (Deterministic Fixture)",
            "fixtureMode": True,
        }

    @router.post("/predict/yield")
    def predict_yield_fixture(payload: YieldPredictInput) -> dict[str, Any]:
        base_map = {
            "Winter Wheat": (6.4, 265.0),
            "Hybrid Maize": (10.8, 215.0),
            "Soybean": (3.9, 460.0),
            "Heirloom Tomato": (54.0, 620.0),
            "Alfalfa Forage": (12.2, 195.0),
        }
        base_y, price = base_map.get(payload.crop, base_map["Winter Wheat"])
        rain_f = min(1.14, max(0.72, 0.80 + (payload.rainfallMm / 120.0) * 0.25))
        fert_f = min(1.18, max(0.75, 0.78 + (payload.fertilizerKgHa / 180.0) * 0.30))
        irr_f = 0.82 + (payload.irrigationCoveragePct / 100.0) * 0.26
        y_ha = round(base_y * rain_f * fert_f * irr_f, 2)
        total_t = round(y_ha * payload.areaHa, 1)
        return {
            "crop": payload.crop,
            "predictedYieldTonHa": y_ha,
            "totalProductionTonnes": total_t,
            "confidenceInterval": f"{y_ha * 0.93:.2f} – {y_ha * 1.07:.2f} t/ha (fixture estimate)",
            "estimatedRevenueUsd": round(total_t * price),
            "drivers": [
                {"factor": "Irrigation Coverage", "impactPct": round((irr_f - 0.82) * 120)},
                {"factor": "Nitrogen & NPK Input", "impactPct": round((fert_f - 0.75) * 100)},
                {"factor": "Seasonal Precipitation", "impactPct": round((rain_f - 0.72) * 100)},
            ],
            "modelVersion": "AgroYield-Heuristic (Deterministic Fixture)",
            "fixtureMode": True,
        }

    return router
