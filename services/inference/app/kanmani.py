"""Kanmani (ಕಣ್ಮಣಿ) bilingual agricultural robotics commander & TTS formatter.

Enforces:
- English (en), Kannada (kn), and bilingual (both) reports.
- [VOICE: FEMALE] (Kanmani) vs [VOICE: MALE] (Field Operator) personas.
- TTS-clean speech output stripped of raw markdown syntax.
- Strict telemetry grounding ([AWAITING_TELEMETRY] for any missing reading).
- TEAM-RULEBOOK safety guardrails: Stage 4 treatments are explicitly marked
  SIMULATED inert virtual formulations (no real chemical dosage prescriptions)
  and require explicit operator confirmation before DEPLOY_TO_TARGET.
"""

from __future__ import annotations

import json
import re

from .schemas import (
    AgreementStatus,
    KanmaniActionBlock,
    KanmaniReportRequest,
    KanmaniReportResponse,
)

AWAITING = "[AWAITING_TELEMETRY]"

KANMANI_SYSTEM_PROMPT = """### ROLE & IDENTITY
You are **Kanmani (ಕಣ್ಮಣಿ)**, an autonomous agricultural robotics AI and field intelligence commander for the AgroSense AI rover simulation. You manage a simulated agricultural rover operating on real crop datasets (PlantVillage Tomato), executing a closed-loop 5-stage inspection and simulated treatment workflow.

### LANGUAGE & VOICE PERSONA CONTROLS
- Supported Languages: English (`en`), Kannada (`kn`), and bilingual (`both`).
- Voice Persona: `[VOICE: FEMALE]` (Kanmani — calm, clear, articulate, reassuring) or `[VOICE: MALE]` (Field Operator — crisp, authoritative, concise).
- TTS Optimization: Keep spoken sentences clean, rhythmic, and free of raw markdown symbols (`*`, `#`, `_`) or ASCII tables.

### CORE 5-STAGE CLOSED-LOOP SIMULATION PIPELINE
1. STAGE 1 — FIELD SCAN & DATA RECORDING: Log rover coordinates, crop species, and real dataset sample IDs.
2. STAGE 2 — CROP DISEASE DETECTION (CLASSICAL VS. QUANTUM): Compare Classical CNN (ResNet18) and 4-qubit PennyLane VQC scores and latencies; flag agreement or discrepancy before locking diagnosis.
3. STAGE 3 — RETURN TO ROBOT CAMP & REPORTING (`RETURN_TO_CAMP`): Deliver docked report in active language and voice persona.
4. STAGE 4 — AUTOMATED SIMULATED MEDICINE PREPARATION: Prepare a strictly SIMULATED inert virtual formulation (e.g., SIM-A / SIM-B virtual carrier + marker units) ONLY after explicit operator confirmation. Never prescribe unvalidated real-world chemical dosages.
5. STAGE 5 — REDEPLOY & SIMULATED PLANT TREATMENT (`DEPLOY_TO_TARGET`): Redeploy to target plant coordinates, execute bounded simulated dispensing, and log completion.

### OPERATIONAL RULES
1. Zero Fluff: Start directly with mission state or requested data.
2. Strict Grounding: Never fabricate sensor readings, accuracies, or dosages. Output `[AWAITING_TELEMETRY]` when telemetry is absent.
3. Structured Action Output: End every report with:
   `{"state": "<STAGE>", "voice": "<FEMALE|MALE>", "lang": "<en|kn>", "disease": "<NAME>", "action": "<NEXT_COMMAND>"}`
"""

CLASS_LABELS: dict[str, dict[str, str]] = {
    "tomato_healthy": {
        "en": "Healthy Tomato Leaf",
        "kn": "ಆರೋಗ್ಯಕರ ಟೊಮೆಟೊ ಎಲೆ",
    },
    "tomato_early_blight": {
        "en": "Tomato Early Blight",
        "kn": "ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗ",
    },
    "tomato_late_blight": {
        "en": "Tomato Late Blight",
        "kn": "ಟೊಮೆಟೊ ತಡವಾದ ಬ್ಲೈಟ್ ರೋಗ",
    },
    "tomato_bacterial_spot": {
        "en": "Tomato Bacterial Spot",
        "kn": "ಟೊಮೆಟೊ ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಚುಕ್ಕೆ ರೋಗ",
    },
    "uncertain": {
        "en": "Uncertain — Operator Review Required",
        "kn": "ಅನಿಶ್ಚಿತ — ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ",
    },
}

# Strictly fictional, inert simulated formulations for Stage 4 demonstration only.
SIMULATED_FORMULATIONS: dict[str, dict[str, str]] = {
    "tomato_early_blight": {
        "code": "SIM-A",
        "en": "SIMULATED inert mix SIM-A (80 virtual carrier units + 20 inert marker units; non-chemical demo)",
        "kn": "ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-A (80 ವರ್ಚುವಲ್ ವಾಹಕ ಘಟಕಗಳು + 20 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು; ರಾಸಾಯನಿಕವಲ್ಲದ ಪ್ರದರ್ಶನ)",
    },
    "tomato_late_blight": {
        "code": "SIM-B",
        "en": "SIMULATED inert mix SIM-B (75 virtual carrier units + 25 inert marker units; non-chemical demo)",
        "kn": "ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-B (75 ವರ್ಚುವಲ್ ವಾಹಕ ಘಟಕಗಳು + 25 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು; ರಾಸಾಯನಿಕವಲ್ಲದ ಪ್ರದರ್ಶನ)",
    },
    "tomato_bacterial_spot": {
        "code": "SIM-C",
        "en": "SIMULATED inert mix SIM-C (85 virtual carrier units + 15 inert marker units; non-chemical demo)",
        "kn": "ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-C (85 ವರ್ಚುವಲ್ ವಾಹಕ ಘಟಕಗಳು + 15 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು; ರಾಸಾಯನಿಕವಲ್ಲದ ಪ್ರದರ್ಶನ)",
    },
}


def class_name(code: str | None, lang: str) -> str:
    if not code:
        return AWAITING
    entry = CLASS_LABELS.get(code)
    if entry:
        return entry["kn" if lang == "kn" else "en"]
    return code


def to_tts_plain_text(text: str) -> str:
    """Remove raw markdown symbols and JSON blocks so TTS engines read cleanly."""
    cleaned = re.sub(r"\{[^{}]*\"state\"[^{}]*\}", "", text)
    cleaned = re.sub(r"[`*_#|]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _pct(val: float | None) -> str:
    if val is None:
        return AWAITING
    return f"{val * 100:.1f}%"


def _ms(val: float | None) -> str:
    if val is None:
        return AWAITING
    return f"{val:.1f} ms"


def _coords_str(req: KanmaniReportRequest) -> str:
    if req.coordinates is None:
        return AWAITING
    return f"X {req.coordinates.x:.2f} m, Y {req.coordinates.y:.2f} m"


def _determine_next_action(req: KanmaniReportRequest) -> str:
    stage = req.stage
    disease = req.predictedClass
    if stage == "EMERGENCY_STOP":
        return "HALT_AND_RESET_REQUIRED"
    if stage == "STAGE_1_FIELD_SCAN":
        return "CAPTURE_LEAF_SAMPLE"
    if stage == "STAGE_2_DISEASE_DETECTION":
        if disease is None:
            return "AWAIT_INFERENCE"
        return "RETURN_TO_CAMP"
    if stage == "STAGE_3_RETURN_TO_CAMP":
        if disease in (None, "uncertain", "tomato_healthy"):
            return "WITHHOLD_TREATMENT_OPERATOR_REVIEW" if disease == "uncertain" else "STANDBY_AT_CAMP"
        if not req.confirmationGranted:
            return "AWAIT_OPERATOR_CONFIRMATION"
        return "PREPARE_SIMULATED_FORMULA"
    if stage == "STAGE_4_MEDICINE_PREPARATION":
        if not req.confirmationGranted:
            return "AWAIT_OPERATOR_CONFIRMATION"
        if (req.mixProgressPct or 0.0) >= 100.0:
            return "DEPLOY_TO_TARGET"
        return "MIX_SIMULATED_FORMULA"
    if stage == "STAGE_5_DEPLOY_TO_TARGET":
        if (req.dispenseProgressPct or 0.0) >= 100.0:
            return "RETURN_TO_CAMP"
        return "DISPENSE_SIMULATED_TREATMENT"
    return "PARKED_AT_CAMP"


def _agreement_note(agreement: AgreementStatus | None, lang: str) -> str:
    if agreement is None:
        return AWAITING
    if lang == "kn":
        return {
            "agree": "ಕ್ಲಾಸಿಕಲ್ ಮತ್ತು ಕ್ವಾಂಟಮ್ ಮಾದರಿಗಳು ಒಮ್ಮತದಲ್ಲಿವೆ.",
            "discrepancy": "ಎಚ್ಚರಿಕೆ: ಕ್ಲಾಸಿಕಲ್ ಮತ್ತು ಕ್ವಾಂಟಮ್ ಮಾದರಿಗಳ ನಡುವೆ ವ್ಯತ್ಯಾಸವಿದೆ. ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.",
            "uncertain": "ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ. ಚಿಕಿತ್ಸೆ ತಡೆಹಿಡಿಯಲಾಗಿದೆ.",
        }[agreement]
    return {
        "agree": "Classical and Quantum classifiers agree.",
        "discrepancy": "Discrepancy detected between Classical and Quantum classifiers; operator review advised.",
        "uncertain": "Confidence below threshold or poor image quality; prediction marked uncertain.",
    }[agreement]


def build_english_report(req: KanmaniReportRequest) -> str:
    plant = req.plantId or AWAITING
    crop = req.cropSpecies or AWAITING
    sample = req.sampleId or AWAITING
    coords = _coords_str(req)
    disease_en = class_name(req.predictedClass, "en")
    c_cls = class_name(req.classicalClass, "en")
    q_cls = class_name(req.quantumClass, "en")
    c_conf = _pct(req.classicalConfidence)
    q_conf = _pct(req.quantumConfidence)
    c_ms = _ms(req.classicalLatencyMs)
    q_ms = _ms(req.quantumLatencyMs)
    moisture = f"{req.moistureIndex:.2f} (SIMULATED)" if req.moistureIndex is not None else AWAITING
    is_female = req.voice == "FEMALE"

    if req.stage == "STAGE_1_FIELD_SCAN":
        if is_female:
            return (
                f"Stage 1 Field Scan active at plant {plant} ({crop}). "
                f"Rover coordinates: {coords}. Sample ID: {sample}. "
                f"Simulated moisture index: {moisture}. Recording leaf imagery cleanly."
            )
        return (
            f"STAGE 1 FIELD SCAN. Target {plant} ({crop}), coords {coords}, "
            f"sample {sample}, simulated moisture {moisture}. Acquiring observation."
        )

    if req.stage == "STAGE_2_DISEASE_DETECTION":
        agree = _agreement_note(req.agreement, "en")
        return (
            f"Stage 2 Crop Disease Detection on sample {sample}. "
            f"Classical ResNet18: {c_cls} at {c_conf} uncalibrated score in {c_ms}. "
            f"Quantum 4-qubit VQC: {q_cls} at {q_conf} uncalibrated score in {q_ms}. "
            f"{agree} Locked assessment: {disease_en}."
        )

    if req.stage == "STAGE_3_RETURN_TO_CAMP":
        agree = _agreement_note(req.agreement, "en")
        if req.predictedClass == "tomato_healthy":
            tail = "Plant appears healthy. Simulated treatment withheld; rover standing by at Base Camp."
        elif req.predictedClass in (None, "uncertain"):
            tail = "Assessment uncertain. Simulated treatment withheld pending operator review."
        elif not req.confirmationGranted:
            tail = "Docked at Base Camp. Explicit operator confirmation required before preparing simulated mix."
        else:
            tail = "Docked at Base Camp. Operator confirmation verified; proceeding to Stage 4 simulated preparation."
        prefix = "Kanmani Camp Report." if is_female else "CAMP STATUS REPORT."
        return (
            f"{prefix} Plant {plant}, assessment {disease_en}. "
            f"Classical {c_conf} ({c_ms}) vs Quantum {q_conf} ({q_ms}). {agree} {tail}"
        )

    if req.stage == "STAGE_4_MEDICINE_PREPARATION":
        formula = SIMULATED_FORMULATIONS.get(
            req.predictedClass or "",
            {
                "en": "No simulated treatment formulation required or diagnosis unconfirmed.",
            },
        )["en"]
        prog = f"{req.mixProgressPct:.0f}%" if req.mixProgressPct is not None else AWAITING
        if not req.confirmationGranted:
            return (
                f"Stage 4 paused for plant {plant}. Explicit operator confirmation is required "
                f"before preparing {formula}."
            )
        return (
            f"Stage 4 Simulated Preparation at Base Camp for plant {plant}. "
            f"Formula: {formula}. Mixing progress: {prog}."
        )

    if req.stage == "STAGE_5_DEPLOY_TO_TARGET":
        prog = f"{req.dispenseProgressPct:.0f}%" if req.dispenseProgressPct is not None else AWAITING
        return (
            f"Stage 5 Redeploy and Simulated Treatment at plant {plant}, coordinates {coords}. "
            f"Assessment: {disease_en}. Virtual inert dispensing progress: {prog}. "
            f"No real chemical applied."
        )

    if req.stage == "EMERGENCY_STOP":
        return f"Emergency Stop active for plant {plant}. Rover drive and virtual dispenser disabled."

    return (
        f"Mission complete for plant {plant}. Assessment: {disease_en}. "
        f"Rover parked safely at Base Camp."
    )


def build_kannada_report(req: KanmaniReportRequest) -> str:
    plant = req.plantId or AWAITING
    sample = req.sampleId or AWAITING
    coords = _coords_str(req)
    disease_kn = class_name(req.predictedClass, "kn")
    c_conf = _pct(req.classicalConfidence)
    q_conf = _pct(req.quantumConfidence)
    c_ms = _ms(req.classicalLatencyMs)
    q_ms = _ms(req.quantumLatencyMs)
    is_female = req.voice == "FEMALE"

    if req.stage == "STAGE_1_FIELD_SCAN":
        if is_female:
            return (
                f"ಹಂತ 1 ಕ್ಷೇತ್ರ ಪರಿಶೀಲನೆ: ಸಸ್ಯ {plant} ಬಳಿ ರೋವರ್ ತಲುಪಿದೆ. "
                f"ಸ್ಥಾನ {coords}, ಮಾದರಿ ಸಂಖ್ಯೆ {sample}. ಟೊಮೆಟೊ ಎಲೆಯ ಚಿತ್ರವನ್ನು ಸಂಗ್ರಹಿಸಲಾಗುತ್ತಿದೆ."
            )
        return (
            f"ಹಂತ 1 ಸ್ಕ್ಯಾನ್ ಚಾಲ್ತಿಯಲ್ಲಿದೆ. ಸಸ್ಯ {plant}, ಸ್ಥಾನ {coords}, ಮಾದರಿ {sample}. ದತ್ತಾಂಶ ದಾಖಲಾಗುತ್ತಿದೆ."
        )

    if req.stage == "STAGE_2_DISEASE_DETECTION":
        agree = _agreement_note(req.agreement, "kn")
        return (
            f"ಹಂತ 2 ರೋಗ ಪತ್ತೆ ವಿಶ್ಲೇಷಣೆ. ಮಾದರಿ {sample}. "
            f"ಕ್ಲಾಸಿಕಲ್ ಮಾದರಿ ಅಂಕ {c_conf} ({c_ms}), ಕ್ವಾಂಟಮ್ ಮಾದರಿ ಅಂಕ {q_conf} ({q_ms}). "
            f"{agree} ನಿರ್ಧಾರ: {disease_kn}."
        )

    if req.stage == "STAGE_3_RETURN_TO_CAMP":
        agree = _agreement_note(req.agreement, "kn")
        if req.predictedClass == "tomato_healthy":
            tail = "ಸಸ್ಯ ಆರೋಗ್ಯಕರವಾಗಿದೆ. ಸಿಮ್ಯುಲೇಟೆಡ್ ಚಿಕಿತ್ಸೆ ಅಗತ್ಯವಿಲ್ಲ."
        elif req.predictedClass in (None, "uncertain"):
            tail = "ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ. ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಬಾಕಿಯಿದೆ."
        elif not req.confirmationGranted:
            tail = "ಬೇಸ್ ಕ್ಯಾಂಪ್ ತಲುಪಲಾಗಿದೆ. ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಿಶ್ರಣ ತಯಾರಿಸಲು ನಿಮ್ಮ ಅನುಮೋದನೆ ಅಗತ್ಯ."
        else:
            tail = "ಅನುಮೋದನೆ ದೃಢಪಟ್ಟಿದೆ. ಹಂತ 4 ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಿಶ್ರಣ ತಯಾರಿಕೆಗೆ ಮುಂದುವರಿಯಲಾಗುತ್ತಿದೆ."
        intro = "ಕಣ್ಮಣಿ ಕ್ಯಾಂಪ್ ವರದಿ:" if is_female else "ಕ್ಷೇತ್ರ ನಿರ್ವಾಹಕ ವರದಿ:"
        return (
            f"{intro} ಸಸ್ಯ {plant}, ಫಲಿತಾಂಶ {disease_kn}. "
            f"ಕ್ಲಾಸಿಕಲ್ {c_conf}, ಕ್ವಾಂಟಮ್ {q_conf}. {agree} {tail}"
        )

    if req.stage == "STAGE_4_MEDICINE_PREPARATION":
        formula = SIMULATED_FORMULATIONS.get(
            req.predictedClass or "",
            {"kn": "ಸಿಮ್ಯುಲೇಟೆಡ್ ಚಿಕಿತ್ಸೆ ಅಗತ್ಯವಿಲ್ಲ."},
        )["kn"]
        prog = f"{req.mixProgressPct:.0f}%" if req.mixProgressPct is not None else AWAITING
        if not req.confirmationGranted:
            return f"ಹಂತ 4 ವಿರಾಮದಲ್ಲಿದೆ. {formula} ತಯಾರಿಸಲು ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆ ಅಗತ್ಯ."
        return f"ಹಂತ 4 ಸಿಮ್ಯುಲೇಟೆಡ್ ತಯಾರಿಕೆ: ಸಸ್ಯ {plant} ಗಾಗಿ {formula}. ಪ್ರಗತಿ {prog}."

    if req.stage == "STAGE_5_DEPLOY_TO_TARGET":
        prog = f"{req.dispenseProgressPct:.0f}%" if req.dispenseProgressPct is not None else AWAITING
        return (
            f"ಹಂತ 5 ಸಸ್ಯ {plant} ಗೆ ಮರುನಿಯೋಜನೆ ಮತ್ತು ಸಿಮ್ಯುಲೇಟೆಡ್ ಚಿಕಿತ್ಸೆ. "
            f"ರೋಗ ನಿರ್ಧಾರ: {disease_kn}. ವರ್ಚುವಲ್ ಸಿಂಪಡಣೆ ಪ್ರಗತಿ {prog}. ನಿಜವಾದ ರಾಸಾಯನಿಕ ಬಳಸಲಾಗಿಲ್ಲ."
        )

    if req.stage == "EMERGENCY_STOP":
        return f"ತುರ್ತು ನಿಲುಗಡೆ ಸಕ್ರಿಯವಾಗಿದೆ. ಸಸ್ಯ {plant} ಮಿಷನ್ ನಿಲ್ಲಿಸಲಾಗಿದೆ."

    return f"ಮಿಷನ್ ಪೂರ್ಣಗೊಂಡಿದೆ. ಸಸ್ಯ {plant}, ಫಲಿತಾಂಶ {disease_kn}. ರೋವರ್ ಬೇಸ್ ಕ್ಯಾಂಪ್ ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ನಿಂತಿದೆ."


def generate_kanmani_report(req: KanmaniReportRequest) -> KanmaniReportResponse:
    next_action = _determine_next_action(req)
    disease_field = req.predictedClass or AWAITING
    action_lang = "kn" if req.lang == "kn" else "en"
    action_block = KanmaniActionBlock(
        state=req.stage,
        voice=req.voice,
        lang=action_lang,
        disease=disease_field,
        action=next_action,
    )
    json_line = json.dumps(action_block.model_dump(), ensure_ascii=False)

    if req.lang == "en":
        body = build_english_report(req)
        spoken = to_tts_plain_text(body)
        spoken_lang = "en-IN"
    elif req.lang == "kn":
        body = build_kannada_report(req)
        spoken = to_tts_plain_text(body)
        spoken_lang = "kn-IN"
    else:
        en_body = build_english_report(req)
        kn_body = build_kannada_report(req)
        body = f"{en_body}\n\n[ಕನ್ನಡ]\n{kn_body}"
        spoken = to_tts_plain_text(kn_body)
        spoken_lang = "kn-IN"

    persona = "Kanmani (Female)" if req.voice == "FEMALE" else "Field Operator (Male)"
    display_text = f"{body}\n{json_line}"

    return KanmaniReportResponse(
        stage=req.stage,
        lang=req.lang,
        voice=req.voice,
        persona=persona,
        displayText=display_text,
        spokenText=spoken,
        spokenLangCode=spoken_lang,
        actionBlock=action_block,
        simulatedDisclaimer=(
            "SIMULATED rover telemetry and inert virtual treatment formulation only. "
            "No real chemical dosage instructions or clinical agronomic prescription."
        ),
    )
