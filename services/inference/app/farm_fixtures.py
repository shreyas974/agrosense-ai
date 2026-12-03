"""Deterministic fixture endpoints for Laxmi frontend Dashboard, Operations, and
tabular Predict tabs while Jeeva's backend services are pending integration.

Strict TEAM-RULEBOOK compliance:
- Every fixture dataset and heuristic calculator is visibly labeled as
  `Deterministic Fixture` so simulated estate figures are never misrepresented
  as real field sensor measurements or real trained tabular models.
- Real leaf pathology (`/api/predict/disease`, `/v1/predict`) remains powered
  by the trained PlantVillage ResNet18 (97.10%) + 4-qubit PennyLane VQC (96.62%).
"""

from __future__ import annotations

import copy
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field


class SnoozeRequest(BaseModel):
    minutes: int = Field(default=120, ge=5, le=1440)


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


def _initial_fields_dashboard() -> dict[str, Any]:
    return {
        "fixtureMode": True,
        "provenance": "Deterministic fixture estate data (simulated values, not live field sensors).",
        "weather": {
            "location": "North Valley Demo Estate · Deterministic Fixture",
            "tempC": 22,
            "condition": "Partly Cloudy (Fixture)",
            "humidityPct": 64,
            "windKmh": 11,
            "precipChancePct": 18,
            "et0MmDay": 4.2,
            "uvIndex": 5,
        },
        "fields": [
            {
                "id": "field-1",
                "name": "Field 1 · North Ridge",
                "crop": "Winter Wheat",
                "variety": "Triticum Hard Red",
                "areaHa": 42.5,
                "status": "optimal",
                "stressIndex": 18,
                "soilMoistureKpa": 28,
                "waterSupplyPct": 86,
                "tempC": 21,
                "soilPh": 6.6,
                "ndvi": 0.84,
                "irrigationActive": False,
                "lastIrrigated": "05:30 AM Today",
                "polygonPoints": "7,10 35,8 37,43 9,46",
                "labelPos": {"x": 22, "y": 26},
                "alert": None,
            },
            {
                "id": "field-2",
                "name": "Field 2 · Suncrest Slope",
                "crop": "Hybrid Maize",
                "variety": "Pioneer P1197",
                "areaHa": 58.0,
                "status": "critical",
                "stressIndex": 79,
                "soilMoistureKpa": 64,
                "waterSupplyPct": 41,
                "tempC": 25,
                "soilPh": 5.7,
                "ndvi": 0.56,
                "irrigationActive": False,
                "lastIrrigated": "2 days ago",
                "polygonPoints": "38,8 68,11 66,46 39,43",
                "labelPos": {"x": 52, "y": 27},
                "alert": {
                    "id": "alert-f2",
                    "title": "Simulated Moisture Deficit & Acidic Drift",
                    "severity": "high",
                    "message": "[Fixture] Simulated root-zone tension at 64 kPa. Run drip irrigation check before afternoon heat.",
                    "category": "moisture",
                    "snoozedUntil": None,
                },
            },
            {
                "id": "field-3",
                "name": "Field 3 · East Terrace",
                "crop": "Soybean",
                "variety": "Asgrow AG38X8",
                "areaHa": 36.2,
                "status": "moderate",
                "stressIndex": 47,
                "soilMoistureKpa": 43,
                "waterSupplyPct": 68,
                "tempC": 23,
                "soilPh": 6.2,
                "ndvi": 0.71,
                "irrigationActive": False,
                "lastIrrigated": "Yesterday · 06:15 PM",
                "polygonPoints": "71,12 93,15 91,49 69,46",
                "labelPos": {"x": 81, "y": 30},
                "alert": {
                    "id": "alert-f3",
                    "title": "Early Canopy Leaf Spot Watch (Fixture)",
                    "severity": "medium",
                    "message": "[Fixture] Simulated scouting pass flagged mild chlorosis along eastern boundary row.",
                    "category": "health",
                    "snoozedUntil": None,
                },
            },
            {
                "id": "field-4",
                "name": "Field 4 · Riverbend Loam (Kanmani Tomato Plot)",
                "crop": "Heirloom Tomato",
                "variety": "Roma VF-92",
                "areaHa": 24.8,
                "status": "optimal",
                "stressIndex": 22,
                "soilMoistureKpa": 24,
                "waterSupplyPct": 91,
                "tempC": 22,
                "soilPh": 6.5,
                "ndvi": 0.87,
                "irrigationActive": True,
                "lastIrrigated": "Active Now · Zone B",
                "polygonPoints": "9,50 37,47 39,87 11,89",
                "labelPos": {"x": 24, "y": 68},
                "alert": None,
            },
            {
                "id": "field-5",
                "name": "Field 5 · South Basin",
                "crop": "Alfalfa Forage",
                "variety": "Vernal Gold",
                "areaHa": 49.4,
                "status": "moderate",
                "stressIndex": 54,
                "soilMoistureKpa": 49,
                "waterSupplyPct": 59,
                "tempC": 24,
                "soilPh": 5.5,
                "ndvi": 0.67,
                "irrigationActive": False,
                "lastIrrigated": "Yesterday · 09:00 AM",
                "polygonPoints": "40,47 66,50 64,88 41,87",
                "labelPos": {"x": 53, "y": 68},
                "alert": {
                    "id": "alert-f5",
                    "title": "Low Soil pH Scenario (5.5 · Fixture)",
                    "severity": "medium",
                    "message": "[Fixture] Simulated low soil pH; verify with lab soil test before any amendment.",
                    "category": "ph",
                    "snoozedUntil": None,
                },
            },
            {
                "id": "field-6",
                "name": "Field 6 · West Orchard",
                "crop": "Winter Wheat",
                "variety": "Syngenta SY Monument",
                "areaHa": 31.1,
                "status": "optimal",
                "stressIndex": 14,
                "soilMoistureKpa": 26,
                "waterSupplyPct": 88,
                "tempC": 21,
                "soilPh": 6.8,
                "ndvi": 0.89,
                "irrigationActive": False,
                "lastIrrigated": "04:45 AM Today",
                "polygonPoints": "69,50 91,53 89,89 67,88",
                "labelPos": {"x": 79, "y": 70},
                "alert": None,
            },
        ],
        "cropDistribution": [
            {"crop": "Winter Wheat", "areaHa": 73.6, "sharePct": 30, "color": "#22C55E"},
            {"crop": "Hybrid Maize", "areaHa": 58.0, "sharePct": 24, "color": "#84CC16"},
            {"crop": "Alfalfa Forage", "areaHa": 49.4, "sharePct": 20, "color": "#10B981"},
            {"crop": "Soybean", "areaHa": 36.2, "sharePct": 15, "color": "#F59E0B"},
            {"crop": "Heirloom Tomato", "areaHa": 24.8, "sharePct": 11, "color": "#38BDF8"},
        ],
        "visionInsights": [
            {
                "id": "vis-1",
                "fieldId": "field-4",
                "fieldName": "Field 4 · Riverbend Loam",
                "crop": "Tomato (PlantVillage v2.1)",
                "diagnosis": "Real PlantVillage ResNet18 (97.10%) + 4-Qubit PennyLane VQC (96.62%) Ready",
                "confidencePct": 97.1,
                "severity": "low",
                "detectedAt": "Live Model Loaded",
                "recommendedAction": "Open Kanmani Rover or Leaf Disease Scanner to classify real tomato leaves.",
            },
            {
                "id": "vis-2",
                "fieldId": "field-2",
                "fieldName": "Field 2 · Suncrest Slope",
                "crop": "Hybrid Maize (Fixture)",
                "diagnosis": "Simulated Moisture & Thermal Stress Scenario",
                "confidencePct": 89.8,
                "severity": "high",
                "detectedAt": "Deterministic Fixture",
                "recommendedAction": "Inspect moisture stress in fixture mode and verify with field sensors.",
            },
        ],
        "tasks": [
            {
                "id": "task-1",
                "title": "[Fixture] Pulse Drip Irrigation · Field 2",
                "category": "Irrigation",
                "fieldId": "field-2",
                "timeWindow": "08:00 – 09:30",
                "completed": False,
            },
            {
                "id": "task-2",
                "title": "[Fixture] Kanmani Rover Canopy Inspection · Field 4",
                "category": "Pesticide",
                "fieldId": "field-4",
                "timeWindow": "10:30 – 12:00",
                "completed": False,
            },
            {
                "id": "task-3",
                "title": "[Fixture] Composite NPK & pH Lab Core Sample · Field 5",
                "category": "Soil Analysis",
                "fieldId": "field-5",
                "timeWindow": "14:00 – 15:15",
                "completed": True,
            },
            {
                "id": "task-4",
                "title": "[Fixture] Greenhouse Block B Canopy Pruning",
                "category": "Harvest",
                "fieldId": "field-4",
                "timeWindow": "16:30 – 17:45",
                "completed": False,
            },
        ],
        "summary": {
            "totalAreaHa": 242.0,
            "avgStressIndex": 39,
            "avgMoistureKpa": 39,
            "activeAlertsCount": 3,
            "aiSummary": (
                "[Deterministic Fixture Mode] Simulated estate overview loaded while field IoT backend is pending. "
                "Real Tomato Leaf Disease inference (97.10% ResNet18 / 96.62% 4-qubit PennyLane VQC on n=207) and Gazebo Rover are live."
            ),
        },
    }


def _initial_operations_overview(tasks: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "fixtureMode": True,
        "provenance": "Deterministic fixture operations data (simulated greenhouse/harvest telemetry).",
        "harvestCompletionPct": 86,
        "greenhousePlots": [
            {
                "id": "gh-1",
                "code": "GH-A1",
                "name": "Hydroponic Bay A1 (Fixture)",
                "crop": "Cherry Tomato",
                "stage": "Fruiting · Week 9",
                "healthPct": 94,
                "tempC": 23.4,
                "humidityPct": 68,
                "moisturePct": 79,
                "status": "optimal",
                "gridPos": {"col": 1, "row": 1},
            },
            {
                "id": "gh-2",
                "code": "GH-A2",
                "name": "Climate Bay A2 (Fixture)",
                "crop": "Sweet Bell Pepper",
                "stage": "Flowering · Week 6",
                "healthPct": 72,
                "tempC": 26.8,
                "humidityPct": 54,
                "moisturePct": 52,
                "status": "moderate",
                "gridPos": {"col": 2, "row": 1},
            },
            {
                "id": "gh-3",
                "code": "GH-B1",
                "name": "Nursery Dome B1 (Fixture)",
                "crop": "English Cucumber",
                "stage": "Harvest Peak",
                "healthPct": 91,
                "tempC": 22.1,
                "humidityPct": 74,
                "moisturePct": 82,
                "status": "optimal",
                "gridPos": {"col": 1, "row": 2},
            },
            {
                "id": "gh-4",
                "code": "GH-B2",
                "name": "Substrate Wing B2 (Fixture)",
                "crop": "Strawberry Albion",
                "stage": "Ripening · Week 11",
                "healthPct": 58,
                "tempC": 25.5,
                "humidityPct": 81,
                "moisturePct": 44,
                "status": "critical",
                "gridPos": {"col": 2, "row": 2},
            },
        ],
        "criticalAlerts": [
            {
                "id": "alert-f2",
                "fieldId": "field-2",
                "fieldName": "Field 2 · Suncrest Slope",
                "category": "moisture",
                "title": "Simulated Moisture Deficit (64 kPa · Fixture)",
                "severity": "high",
                "message": "[Fixture] Simulated root-zone tension critical; verify irrigation schedule.",
            },
            {
                "id": "alert-f3",
                "fieldId": "field-3",
                "fieldName": "Field 3 · East Terrace",
                "category": "health",
                "title": "Early Canopy Leaf Spot Watch (Fixture)",
                "severity": "medium",
                "message": "[Fixture] Simulated scouting pass flagged mild spotting on eastern rows.",
            },
            {
                "id": "alert-f5",
                "fieldId": "field-5",
                "fieldName": "Field 5 · South Basin",
                "category": "ph",
                "title": "Low Soil pH Scenario (5.5 · Fixture)",
                "severity": "medium",
                "message": "[Fixture] Simulated acidic drift; confirm via soil laboratory test.",
            },
        ],
        "resourceSeries": [
            {"day": "Nov 20", "waterLitersK": 42, "fertilizerKg": 145, "targetKg": 150},
            {"day": "Nov 22", "waterLitersK": 39, "fertilizerKg": 138, "targetKg": 150},
            {"day": "Nov 24", "waterLitersK": 48, "fertilizerKg": 162, "targetKg": 155},
            {"day": "Nov 26", "waterLitersK": 44, "fertilizerKg": 151, "targetKg": 155},
            {"day": "Nov 28", "waterLitersK": 37, "fertilizerKg": 129, "targetKg": 145},
            {"day": "Nov 30", "waterLitersK": 41, "fertilizerKg": 140, "targetKg": 145},
            {"day": "Dec 02", "waterLitersK": 45, "fertilizerKg": 154, "targetKg": 150},
            {"day": "Dec 03", "waterLitersK": 38, "fertilizerKg": 134, "targetKg": 145},
        ],
        "harvestProgress": [
            {
                "id": "hrv-1",
                "batchCode": "B-2041",
                "plotName": "Hydroponic Bay A1",
                "crop": "Cherry Tomato",
                "targetKg": 1850,
                "harvestedKg": 1720,
                "progressPct": 93,
                "grade": "Grade A+",
                "status": "In Progress",
            },
            {
                "id": "hrv-2",
                "batchCode": "B-2042",
                "plotName": "Nursery Dome B1",
                "crop": "English Cucumber",
                "targetKg": 2400,
                "harvestedKg": 2400,
                "progressPct": 100,
                "grade": "Grade A+",
                "status": "Completed",
            },
            {
                "id": "hrv-3",
                "batchCode": "B-2043",
                "plotName": "Riverbend Loam · F4",
                "crop": "Heirloom Tomato",
                "targetKg": 4200,
                "harvestedKg": 3440,
                "progressPct": 82,
                "grade": "Grade A",
                "status": "In Progress",
            },
            {
                "id": "hrv-4",
                "batchCode": "B-2044",
                "plotName": "Substrate Wing B2",
                "crop": "Strawberry Albion",
                "targetKg": 960,
                "harvestedKg": 662,
                "progressPct": 69,
                "grade": "Grade B",
                "status": "In Progress",
            },
        ],
        "tasks": tasks,
    }


def create_farm_fixtures_router() -> APIRouter:
    router = APIRouter(prefix="/api", tags=["farm-fixtures"])
    state_dashboard = _initial_fields_dashboard()
    state_operations = _initial_operations_overview(state_dashboard["tasks"])

    def _recompute_summary() -> None:
        fields = state_dashboard["fields"]
        state_dashboard["summary"]["avgStressIndex"] = round(
            sum(f["stressIndex"] for f in fields) / max(1, len(fields))
        )
        state_dashboard["summary"]["avgMoistureKpa"] = round(
            sum(f["soilMoistureKpa"] for f in fields) / max(1, len(fields))
        )
        state_dashboard["summary"]["activeAlertsCount"] = sum(
            1 for f in fields if f.get("alert") and not f["alert"].get("snoozedUntil")
        )

    @router.get("/fields")
    def get_fields_dashboard() -> dict[str, Any]:
        _recompute_summary()
        return copy.deepcopy(state_dashboard)

    @router.get("/operations/overview")
    def get_operations_overview() -> dict[str, Any]:
        state_operations["tasks"] = state_dashboard["tasks"]
        return copy.deepcopy(state_operations)

    @router.post("/fields/{field_id}/water")
    def water_field(field_id: str) -> dict[str, Any]:
        for field in state_dashboard["fields"]:
            if field["id"] == field_id:
                field["irrigationActive"] = True
                field["lastIrrigated"] = "Simulated Drip Active Now (Fixture)"
                field["soilMoistureKpa"] = max(22, int(field["soilMoistureKpa"]) - 16)
                field["waterSupplyPct"] = min(96, int(field["waterSupplyPct"]) + 18)
                field["stressIndex"] = max(14, int(field["stressIndex"]) - 20)
                if field["stressIndex"] < 35:
                    field["status"] = "optimal"
                elif field["stressIndex"] < 65:
                    field["status"] = "moderate"
                _recompute_summary()
                return {"field": copy.deepcopy(field), "fixtureMode": True}
        raise HTTPException(status_code=404, detail=f"Unknown fieldId: {field_id}")

    @router.post("/fields/{field_id}/alerts/snooze")
    def snooze_field_alert(field_id: str, payload: SnoozeRequest | None = None) -> dict[str, Any]:
        mins = payload.minutes if payload else 120
        until = (datetime.now(timezone.utc) + timedelta(minutes=mins)).isoformat()
        for field in state_dashboard["fields"]:
            if field["id"] == field_id:
                if field.get("alert"):
                    field["alert"]["snoozedUntil"] = until
                _recompute_summary()
                return {"field": copy.deepcopy(field), "fixtureMode": True}
        raise HTTPException(status_code=404, detail=f"Unknown fieldId: {field_id}")

    @router.patch("/operations/tasks/{task_id}/toggle")
    @router.post("/operations/tasks/{task_id}/toggle")
    def toggle_task(task_id: str) -> dict[str, Any]:
        for task in state_dashboard["tasks"]:
            if task["id"] == task_id:
                task["completed"] = not bool(task["completed"])
                return {"task": copy.deepcopy(task), "fixtureMode": True}
        raise HTTPException(status_code=404, detail=f"Unknown taskId: {task_id}")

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
