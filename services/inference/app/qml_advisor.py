"""Kanmani (ಕಣ್ಮಣಿ) Conversational Farming & QML Knowledge Brain.

Features:
- Strictly enforces ONE locked active language (`en` pure English OR `kn` pure natural Kannada)
  without mixed-language clutter.
- Grounded in live Classical ResNet18 CNN + 4-qubit PennyLane VQC predictions, real held-out
  PlantVillage evaluation metrics, and live Gazebo / browser rover telemetry.
- Uses local Ollama LLM when an Ollama server & model are running locally, and cleanly uses
  a curated domain-grounded bilingual agronomic + QML knowledge engine when Ollama is offline.
- Obeys TEAM-RULEBOOK guardrails: never invents metrics, never claims quantum advantage,
  distinguishes educational IPM guidance from SIMULATED rover mixes, and never directly
  triggers unconfirmed irrigation or treatment.
"""

from __future__ import annotations

import json
import os
from typing import Any, Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field

from .kanmani import AWAITING, CLASS_LABELS, to_tts_plain_text

LockedLang = Literal["en", "kn"]
VoiceGender = Literal["FEMALE", "MALE"]


class KanmaniChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=1200)
    lang: LockedLang = "en"
    voice: VoiceGender = "FEMALE"
    plantId: str | None = None


class KanmaniChatResponse(BaseModel):
    reply: str
    spokenText: str
    lang: LockedLang
    voice: VoiceGender
    persona: str
    source: Literal["ollama-grounded", "qml-agronomy-kb"]
    topic: str
    qmlContextUsed: bool
    actionBlock: dict[str, str]


AGRONOMY_KB: dict[str, dict[str, str]] = {
    "tomato_early_blight": {
        "en": (
            "Early Blight (Alternaria solani) in tomatoes typically shows dark concentric target-like "
            "rings on older lower leaves with surrounding yellowing. Practical IPM steps include pruning "
            "heavily affected lower foliage, avoiding overhead evening irrigation, mulching soil to prevent "
            "rain splash, rotating away from nightshades, and consulting a local agricultural extension officer "
            "before applying any registered bio-fungicide or copper/organic spray. In AgroSense simulation, "
            "Stage 4 uses fictional inert formula SIM-A only after explicit operator confirmation."
        ),
        "kn": (
            "ಟೊಮೆಟೊ ಬೆಳೆಯಲ್ಲಿ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗವು ಸಾಮಾನ್ಯವಾಗಿ ಕೆಳಗಿನ ಹಳೆಯ ಎಲೆಗಳಲ್ಲಿ ಗಾಢ ಕಂದು ವೃತ್ತಾಕಾರದ "
            "ಚುಕ್ಕೆಗಳು ಮತ್ತು ಸುತ್ತಲೂ ಹಳದಿ ಬಣ್ಣದೊಂದಿಗೆ ಕಾಣಿಸಿಕೊಳ್ಳುತ್ತದೆ. ಇದನ್ನು ನಿಯಂತ್ರಿಸಲು ರೋಗಪೀಡಿತ ಕೆಳಗಿನ "
            "ಎಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕಿ, ಸಂಜೆ ಮೇಲಿನಿಂದ ನೀರು ಸಿಂಪಡಿಸುವುದನ್ನು ತಪ್ಪಿಸಿ, ಮಣ್ಣಿಗೆ ಮಲ್ಚಿಂಗ್ ಮಾಡಿ ಮತ್ತು "
            "ಬೆಳೆ ಆವರ್ತನ ಪಾಲಿಸಿ. ಯಾವುದೇ ಜೈವಿಕ ಅಥವಾ ಶಿಲೀಂಧ್ರನಾಶಕ ಬಳಸುವ ಮುನ್ನ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ. "
            "ಸಿಮ್ಯುಲೇಶನ್ ನಲ್ಲಿ ಹಂತ 4 ರಲ್ಲಿ ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆಯ ನಂತರ ಮಾತ್ರ ನಿಷ್ಕ್ರಿಯ SIM-A ಮಿಶ್ರಣ ಬಳಸಲಾಗುತ್ತದೆ."
        ),
    },
    "tomato_late_blight": {
        "en": (
            "Late Blight (Phytophthora infestans) spreads rapidly during cool, humid, wet weather, causing "
            "water-soaked dark lesions on leaves and stems with white fungal growth underneath in high humidity. "
            "Key field practices are maximizing airflow via trellising and pruning, switching strictly to root-zone "
            "drip irrigation, removing severely infected plants promptly to limit spore spread, and consulting your "
            "local agronomy extension before any field treatment. In this simulator, Stage 4 prepares fictional inert "
            "mix SIM-B only after explicit confirmation."
        ),
        "kn": (
            "ಟೊಮೆಟೊ ತಡವಾದ ಬ್ಲೈಟ್ ರೋಗವು ತಂಪಾದ ಮತ್ತು ತೇವಾಂಶ ಹೆಚ್ಚಿರುವ ಮಳೆಗಾಲದಲ್ಲಿ ವೇಗವಾಗಿ ಹರಡುತ್ತದೆ. "
            "ಎಲೆಗಳು ಮತ್ತು ಕಾಂಡಗಳಲ್ಲಿ ನೀರು ನೆನೆದಂತಹ ಕಪ್ಪು ಮಚ್ಚೆಗಳು ಕಾಣಿಸಿಕೊಳ್ಳುತ್ತವೆ. ತಡೆಗಟ್ಟಲು ಗಾಳಿಯಾಡುವಂತೆ "
            "ಬಳ್ಳಿಗಳನ್ನು ಕಟ್ಟಿ, ಬೇರಿನ ಭಾಗಕ್ಕೆ ಮಾತ್ರ ಹನಿ ನೀರಾವರಿ ನೀಡಿ, ತೀವ್ರವಾಗಿ ಬಾಧಿತ ಸಸ್ಯಗಳನ್ನು ಪ್ರತ್ಯೇಕಿಸಿ "
            "ಮತ್ತು ಸ್ಥಳೀಯ ಕೃಷಿ ವಿಜ್ಞಾನ ಕೇಂದ್ರದ ಸಲಹೆ ಪಡೆಯಿರಿ. ಸಿಮ್ಯುಲೇಶನ್ ನಲ್ಲಿ ಅನುಮೋದನೆಯ ನಂತರ ಮಾತ್ರ ನಿಷ್ಕ್ರಿಯ SIM-B "
            "ಬಳಸಲಾಗುತ್ತದೆ."
        ),
    },
    "tomato_bacterial_spot": {
        "en": (
            "Bacterial Spot (Xanthomonas species) produces small dark water-soaked specks on tomato leaves "
            "and fruit that later turn brown and rough. Because it spreads via splashed water, tools, and "
            "contaminated seed, use certified disease-free seedlings, sanitize pruning tools, irrigate at soil "
            "level early in the morning, and avoid working wet foliage. Consult local extension guidelines for "
            "approved preventive copper or biological bactericides. In simulation, Stage 4 uses fictional inert mix SIM-C."
        ),
        "kn": (
            "ಟೊಮೆಟೊ ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಚುಕ್ಕೆ ರೋಗವು ಎಲೆಗಳು ಮತ್ತು ಕಾಯಿಗಳ ಮೇಲೆ ಸಣ್ಣ ಗಾಢ ಕಪ್ಪು ಚುಕ್ಕೆಗಳನ್ನು ಉಂಟುಮಾಡುತ್ತದೆ. "
            "ಇದು ನೀರಿನ ಸಿಂಪಡಣೆ, ಉಪಕರಣಗಳು ಮತ್ತು ಬೀಜಗಳ ಮೂಲಕ ಹರಡುವುದರಿಂದ ರೋಗಮುಕ್ತ ಸಸಿಗಳನ್ನು ಬಳಸಿ, ಕತ್ತರಿಸುವ "
            "ಉಪಕರಣಗಳನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಿ, ಬೆಳಿಗ್ಗೆ ಬೇರಿನ ಬಳಿ ನೀರು ಕೊಡಿ ಮತ್ತು ಎಲೆಗಳು ಒದ್ದೆಯಿರುವಾಗ ಕೆಲಸ ಮಾಡುವುದನ್ನು ತಪ್ಪಿಸಿ. "
            "ಸೂಕ್ತ ತಡೆಗಟ್ಟುವ ಚಿಕಿತ್ಸೆಗಾಗಿ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ."
        ),
    },
    "tomato_healthy": {
        "en": (
            "The assessed leaf shows healthy green canopy characteristics with no active blight or bacterial spot "
            "detected. Maintain balanced drip irrigation, monitor lower leaves twice weekly, keep soil organic matter "
            "rich with well-composted manure or vermicompost, and withhold any treatment when no disease is confirmed."
        ),
        "kn": (
            "ಪರಿಶೀಲಿಸಿದ ಟೊಮೆಟೊ ಎಲೆಯು ಆರೋಗ್ಯಕರ ಹಸಿರು ಸ್ಥಿತಿಯಲ್ಲಿದೆ ಮತ್ತು ಯಾವುದೇ ಬ್ಲೈಟ್ ಅಥವಾ ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಚುಕ್ಕೆ "
            "ಕಂಡುಬಂದಿಲ್ಲ. ಸಮತೋಲಿತ ಹನಿ ನೀರಾವರಿ ಮುಂದುವರಿಸಿ, ವಾರಕ್ಕೆ ಎರಡು ಬಾರಿ ಕೆಳಗಿನ ಎಲೆಗಳನ್ನು ಗಮನಿಸಿ, "
            "ಎರೆಹುಳು ಗೊಬ್ಬರದಿಂದ ಮಣ್ಣಿನ ಫಲವತ್ತತೆ ಕಾಪಾಡಿ ಮತ್ತು ರೋಗವಿಲ್ಲದಾಗ ಯಾವುದೇ ಚಿಕಿತ್ಸೆ ನೀಡಬೇಡಿ."
        ),
    },
    "soil_health": {
        "en": (
            "For tomato soil health, aim for well-drained loamy soil at pH 6.0 to 6.8 with rich organic carbon. "
            "Test soil NPK and micronutrients before top-dressing: nitrogen supports vegetative canopy, phosphorus "
            "aids root establishment, potassium improves fruit quality and stress tolerance, and steady calcium plus "
            "consistent moisture helps prevent blossom-end rot. Apply compost or vermicompost before transplanting "
            "and mulch crop beds to retain moisture and buffer soil temperature."
        ),
        "kn": (
            "ಟೊಮೆಟೊ ಬೆಳೆಗೆ ಉತ್ತಮ ನೀರು ಬಸಿದುಹೋಗುವ ಮತ್ತು 6.0 ರಿಂದ 6.8 ಪಿಎಚ್ ಮೌಲ್ಯವಿರುವ ಮಣ್ಣು ಸೂಕ್ತವಾಗಿದೆ. "
            "ಗೊಬ್ಬರ ಹಾಕುವ ಮುನ್ನ ಮಣ್ಣಿನ ಪರೀಕ್ಷೆ ಮಾಡಿಸಿ. ಸಾರಜನಕ ಎಲೆಗಳ ಬೆಳವಣಿಗೆಗೆ, ರಂಜಕ ಬೇರುಗಳ ಬಲಕ್ಕೆ ಮತ್ತು "
            "ಪೊಟ್ಯಾಶ್ ಹಣ್ಣಿನ ಗುಣಮಟ್ಟಕ್ಕೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ. ನಿಯಮಿತ ತೇವಾಂಶ ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಹಣ್ಣಿನ ತುದಿ ಕೊಳೆಯುವುದನ್ನು "
            "ತಡೆಯುತ್ತದೆ. ನಾಟಿ ಮಾಡುವ ಮುನ್ನ ಕೊಟ್ಟಿಗೆ ಗೊಬ್ಬರ ಅಥವಾ ಎರೆಹುಳು ಗೊಬ್ಬರ ಸೇರಿಸಿ ಮಲ್ಚಿಂಗ್ ಮಾಡಿ."
        ),
    },
    "irrigation": {
        "en": (
            "Drip irrigation early in the morning is ideal for tomatoes because it keeps foliage dry and lowers "
            "fungal and bacterial disease pressure. Water deeply and consistently rather than alternating between "
            "drought and flooding, which stresses roots and cracks fruit. In AgroSense, rover moisture values are "
            "SIMULATED normalized indices, and any simulated irrigation action requires explicit operator confirmation."
        ),
        "kn": (
            "ಟೊಮೆಟೊ ಬೆಳೆಗೆ ಬೆಳಗಿನ ಜಾವ ಹನಿ ನೀರಾವರಿ ನೀಡುವುದು ಅತ್ಯುತ್ತಮ, ಏಕೆಂದರೆ ಎಲೆಗಳು ಒಣಗಿದ್ದು ಶಿಲೀಂಧ್ರ ಮತ್ತು "
            "ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ರೋಗಗಳ ಅಪಾಯ ಕಡಿಮೆಯಾಗುತ್ತದೆ. ಮಣ್ಣು ಸಂಪೂರ್ಣ ಒಣಗದಂತೆ ಅಥವಾ ನೀರು ನಿಲ್ಲದಂತೆ ನಿಯಮಿತ ತೇವಾಂಶ "
            "ಕಾಪಾಡಿ. ಅಗ್ರೋಸೆನ್ಸ್ ಸಿಮ್ಯುಲೇಶನ್ ನಲ್ಲಿ ತೋರಿಸುವ ತೇವಾಂಶ ಮೌಲ್ಯವು ಸಿಮ್ಯುಲೇಟೆಡ್ ಸೂಚ್ಯಂಕವಾಗಿದೆ ಮತ್ತು "
            "ಪ್ರತಿ ಸಿಮ್ಯುಲೇಟೆಡ್ ನೀರಾವರಿ ಕ್ರಿಯೆಗೆ ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆ ಅಗತ್ಯ."
        ),
    },
    "weather": {
        "en": (
            "Before heavy rain or humid spells, clear drainage channels between crop rows, stake and prune lower "
            "branches off the soil surface, and inspect canopies right after rainfall for early blight or late blight "
            "lesions. During high heat waves, mulch beds, irrigate at dawn, and consider shade netting during peak "
            "afternoon hours to prevent blossom drop."
        ),
        "kn": (
            "ಭಾರಿ ಮಳೆ ಅಥವಾ ಹೆಚ್ಚು ತೇವಾಂಶವಿರುವ ಹವಾಮಾನಕ್ಕೆ ಮುನ್ನ ಸಾಲುಗಳ ನಡುವೆ ನೀರು ಹರಿದುಹೋಗುವ ಕಾಲುವೆಗಳನ್ನು "
            "ಸ್ವಚ್ಛಗೊಳಿಸಿ, ಸಸ್ಯಗಳಿಗೆ ಆಧಾರ ಕಟ್ಟಿ ಮತ್ತು ಕೆಳಗಿನ ಎಲೆಗಳು ಮಣ್ಣಿಗೆ ತಾಗದಂತೆ ನೋಡಿಕೊಳ್ಳಿ. ಮಳೆಯ ನಂತರ "
            "ಬ್ಲೈಟ್ ಲಕ್ಷಣಗಳಿಗಾಗಿ ತಕ್ಷಣ ಪರಿಶೀಲಿಸಿ. ತೀವ್ರ ಬಿಸಿಲಿನಲ್ಲಿ ಮಲ್ಚಿಂಗ್ ಮಾಡಿ ಮತ್ತು ಬೆಳಿಗ್ಗೆ ನೀರು ಹಾಯಿಸಿ."
        ),
    },
}


async def _try_ollama(prompt: str, system: str, lang: LockedLang = "en") -> str | None:
    base = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            tags = await client.get(f"{base}/api/tags")
            if tags.status_code != 200:
                return None
            models = tags.json().get("models") or []
            if not models:
                return None
            order = ("gemma3", "gemma", "qwen2.5", "qwen3", "llama") if lang == "kn" else ("qwen2.5", "gemma3", "qwen3", "llama")
            preferred = models[0]["name"]
            for key in order:
                match = next((m["name"] for m in models if key in m["name"].lower()), None)
                if match:
                    preferred = match
                    break
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                f"{base}/api/generate",
                json={
                    "model": preferred,
                    "system": system,
                    "prompt": prompt,
                    "stream": False,
                    "keep_alive": "15m",
                    "options": {"temperature": 0.2, "num_predict": 220},
                },
            )
            if resp.status_code == 200:
                text = (resp.json().get("response") or "").strip()
                if text:
                    return text
    except Exception:
        return None
    return None


def _build_qml_explanation(lang: LockedLang, state: dict[str, Any]) -> str:
    pred = state.get("prediction")
    bench = state.get("benchmark") or {}
    models_b = bench.get("models") or {}
    c_bench = (models_b.get("classicalFullCnn") or {}).get("test") or {}
    q_bench = (models_b.get("quantumVqc4Qubit") or {}).get("test") or {}
    c_acc = f"{c_bench['accuracy'] * 100:.1f}%" if "accuracy" in c_bench else AWAITING
    q_acc = f"{q_bench['accuracy'] * 100:.1f}%" if "accuracy" in q_bench else AWAITING
    n_test = c_bench.get("testSamples", "?")

    if pred:
        c = pred["classical"]
        q = pred["quantum"]
        cls_en = pred.get("displayNameEn", pred.get("predictedClass", AWAITING))
        cls_kn = pred.get("displayNameKn", cls_en)
        agree = pred.get("agreement", "uncertain")
        if lang == "kn":
            return (
                f"ಕಣ್ಮಣಿ ಪ್ರಾಥಮಿಕ ಕ್ವಾಂಟಮ್ ವಿಶ್ಲೇಷಣೆ: ಪ್ರಸ್ತುತ ಎಲೆ ಮಾದರಿಯಲ್ಲಿ ನಮ್ಮ ಪ್ರಾಥಮಿಕ 4-ಕ್ಯೂಬಿಟ್ ಪೆನ್ನಿಲೇನ್ "
                f"ಎಂಟ್ಯಾಂಗಲ್ಡ್ ಕ್ವಾಂಟಮ್ ಸರ್ಕ್ಯೂಟ್ (84 ಪ್ಯಾರಾಮೀಟರ್‌ಗಳು) {q['displayNameKn']} "
                f"({q['confidence'] * 100:.1f}% ಅಂಕ, {q['latencyMs']:.1f} ಮಿ.ಸೆ.) ಎಂದು ಗುರುತಿಸಿದೆ. "
                f"ಪರಿಶೀಲನಾ ಕ್ಲಾಸಿಕಲ್ ResNet18 ಮಾದರಿಯು {c['displayNameKn']} "
                f"({c['confidence'] * 100:.1f}% ಅಂಕ, {c['latencyMs']:.1f} ಮಿ.ಸೆ.) ಎಂದು ಗುರುತಿಸಿದೆ. "
                f"ಅಂತಿಮ ನಿರ್ಧಾರ: {cls_kn}. ನಿಜವಾದ ಪ್ಲಾಂಟ್ ವಿಲೇಜ್ ಪರೀಕ್ಷಾ ಸೆಟ್ ನಲ್ಲಿ (n={n_test}) ಪ್ರಾಥಮಿಕ ಕ್ವಾಂಟಮ್ ನಿಖರತೆ "
                f"{q_acc} ಮತ್ತು ಕ್ಲಾಸಿಕಲ್ ನಿಖರತೆ {c_acc} ಆಗಿದೆ (default.qubit ಸ್ಟೇಟ್‌ವೆಕ್ಟರ್ ಸಿಮ್ಯುಲೇಶನ್)."
            )
        return (
            f"Primary Quantum VQC diagnosis summary: On the current leaf sample, our primary 4-qubit PennyLane "
            f"Entangled Data-Re-Uploading VQC (84 params, 8 Z/ZZ observables) predicted {q['displayNameEn']} "
            f"({q['confidence'] * 100:.1f}% uncalibrated score in {q['latencyMs']:.1f} ms), cross-checked by "
            f"Classical ResNet18 ({c['displayNameEn']}, {c['confidence'] * 100:.1f}% in {c['latencyMs']:.1f} ms). "
            f"Consensus status: {agree}; locked assessment: {cls_en}. On our held-out PlantVillage test split (n={n_test}), "
            f"the 84-param 4-qubit Quantum VQC measured {q_acc} vs. {c_acc} for the 8.4M-param ResNet18 head "
            f"(running on default.qubit classical statevector simulation)."
        )

    if lang == "kn":
        return (
            f"ಪ್ರಾಥಮಿಕ ಕ್ವಾಂಟಮ್ ಮಾದರಿ ವಿವರ: ಈ ವ್ಯವಸ್ಥೆಯು ಪ್ರಾಥಮಿಕವಾಗಿ 4-ಕ್ಯೂಬಿಟ್, 4-ಲೇಯರ್ ಪೆನ್ನಿಲೇನ್ "
            f"ಎಂಟ್ಯಾಂಗಲ್ಡ್ ಡೇಟಾ-ರಿ-ಅಪ್‌ಲೋಡಿಂಗ್ VQC (ಕೇವಲ 84 ಪ್ಯಾರಾಮೀಟರ್‌ಗಳು) ಬಳಸುತ್ತದೆ ಮತ್ತು ಕ್ಲಾಸಿಕಲ್ ResNet18 "
            f"ಅನ್ನು ಪರಿಶೀಲನೆಗೆ ಬಳಸುತ್ತದೆ. ಪ್ಲಾಂಟ್ ವಿಲೇಜ್ ಪರೀಕ್ಷಾ ಸೆಟ್ ನಲ್ಲಿ (n={n_test}) ಕ್ವಾಂಟಮ್ ನಿಖರತೆ {q_acc} "
            f"ಮತ್ತು ಕ್ಲಾಸಿಕಲ್ ನಿಖರತೆ {c_acc} ದಾಖಲಾಗಿದೆ. ಲೈವ್ ಮಾದರಿ ಸ್ಕ್ಯಾನ್ ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ ({AWAITING})."
        )
    return (
        f"How Kanmani's Primary Quantum VQC works: Train-fitted PCA(4) leaf features are re-uploaded across 4 "
        f"entangled PennyLane layers with 8 PauliZ / PauliZ⊗PauliZ observables (only 84 trainable parameters), "
        f"achieving {q_acc} held-out PlantVillage accuracy (n={n_test}) compared with {c_acc} for the 8.4M-param "
        f"Classical ResNet18 head (on default.qubit statevector simulation). Live sample telemetry is currently "
        f"{AWAITING}—select or upload a leaf to run live quantum classification."
    )


def _detect_topic(msg_lower: str, state: dict[str, Any]) -> str:
    if any(k in msg_lower for k in ("quantum", "qml", "vqc", "qubit", "pennylane", "classical", "cnn", "resnet", "model", "accuracy", "diagnos", "ಕ್ವಾಂಟಮ್", "ಮಾದರಿ", "ನಿಖರತೆ")):
        return "qml_explain"
    if any(k in msg_lower for k in ("rover", "gazebo", "lidar", "camp", "status", "stage", "position", "where", "ರೋವರ್", "ಸ್ಥಿತಿ", "ಕ್ಯಾಂಪ್", "ಎಲ್ಲಿದೆ")):
        return "rover_status"
    if any(k in msg_lower for k in ("early blight", "alternaria", "ಆರಂಭಿಕ ಬ್ಲೈಟ್")):
        return "tomato_early_blight"
    if any(k in msg_lower for k in ("late blight", "phytophthora", "ತಡವಾದ ಬ್ಲೈಟ್")):
        return "tomato_late_blight"
    if any(k in msg_lower for k in ("bacterial", "spot", "xanthomonas", "ಬ್ಯಾಕ್ಟೀರಿಯಲ್", "ಚುಕ್ಕೆ")):
        return "tomato_bacterial_spot"
    if any(k in msg_lower for k in ("soil", "npk", "fertilizer", "compost", "ph", "ಮಣ್ಣ", "ಗೊಬ್ಬರ")):
        return "soil_health"
    if any(k in msg_lower for k in ("water", "irrigat", "moisture", "drip", "ನೀರು", "ನೀರಾವರಿ", "ತೇವಾಂಶ")):
        return "irrigation"
    if any(k in msg_lower for k in ("weather", "rain", "heat", "humid", "monsoon", "ಹವಾಮಾನ", "ಮಳೆ", "ಬಿಸಿಲು")):
        return "weather"
    cleaned_kn_health = msg_lower.replace("ಆರೋಗ್ಯ", "")
    if any(k in cleaned_kn_health for k in ("treat", "remedy", "cure", "spray", "medicine", "organic", "disease", "ಚಿಕಿತ್ಸೆ", "ಔಷಧಿ", "ರೋಗ")):
        pred_cls = (state.get("prediction") or {}).get("predictedClass")
        if pred_cls in AGRONOMY_KB:
            return pred_cls
        return "tomato_early_blight"
    return "general"


async def answer_farming_question(
    req: KanmaniChatRequest,
    bridge_state: dict[str, Any],
) -> KanmaniChatResponse:
    lang: LockedLang = req.lang
    voice: VoiceGender = req.voice
    persona = "Kanmani (Female)" if voice == "FEMALE" else "Field Operator (Male)"
    topic = _detect_topic(req.message.lower(), bridge_state)

    pred = bridge_state.get("prediction")
    rover = bridge_state.get("rover") or {}
    stage = str(bridge_state.get("kanmaniStage") or "MISSION_COMPLETE")
    disease_code = (pred or {}).get("predictedClass") or AWAITING

    # Grounded context summary for optional local Ollama model
    lang_rule = (
        "Respond ONLY in clear, natural Kannada (ಕನ್ನಡ) with zero English paragraphs."
        if lang == "kn"
        else "Respond ONLY in clear, direct English with zero Kannada clutter."
    )
    tone_rule = (
        "Tone: calm, articulate, reassuring agricultural commander Kanmani."
        if voice == "FEMALE"
        else "Tone: crisp, authoritative, concise Field Operator."
    )
    system_prompt = (
        f"You are Kanmani, an agricultural robotics & QML advisor. {lang_rule} {tone_rule} "
        f"Never invent sensor readings or claim quantum advantage. Never prescribe real toxic chemical dosages. "
        f"Keep output TTS-friendly without markdown asterisks or tables. "
        f"Live context JSON: {json.dumps({'stage': stage, 'target': rover.get('target'), 'x': rover.get('x'), 'y': rover.get('y'), 'gazeboConnected': bridge_state.get('gazeboConnected'), 'prediction': pred.get('predictedClass') if pred else None}, ensure_ascii=False)}"
    )

    ollama_reply = await _try_ollama(req.message, system_prompt, lang=lang)
    if ollama_reply:
        reply = to_tts_plain_text(ollama_reply)
        source: Literal["ollama-grounded", "qml-agronomy-kb"] = "ollama-grounded"
    else:
        source = "qml-agronomy-kb"
        if topic == "qml_explain":
            reply = _build_qml_explanation(lang, bridge_state)
        elif topic == "rover_status":
            x = rover.get("x")
            y = rover.get("y", rover.get("z"))
            coord_txt = f"X {x:.2f} m, Y {y:.2f} m" if isinstance(x, (int, float)) and isinstance(y, (int, float)) else AWAITING
            target = rover.get("target") or AWAITING
            gz_mode = "live Gazebo physics" if bridge_state.get("gazeboConnected") else "browser 3D simulation"
            if lang == "kn":
                reply = (
                    f"ರೋವರ್ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ: ಗುರಿ ಸಸ್ಯ {target}, ಸ್ಥಾನ {coord_txt}, ಹಂತ {bridge_state.get('stage', 'IDLE')}. "
                    f"ಲಿಡಾರ್ ಸ್ಕ್ಯಾನ್ ಗಳು: {rover.get('scanCount', 0)}, ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಿಶ್ರಣ ಪ್ರಗತಿ {bridge_state.get('batchPct', 0):.0f}%, "
                    f"ಸಿಂಪಡಣೆ ಪ್ರಗತಿ {bridge_state.get('dosePct', 0):.0f}%."
                )
            else:
                reply = (
                    f"Rover status ({gz_mode}): target plant {target}, coordinates {coord_txt}, "
                    f"active pipeline stage {bridge_state.get('stage', 'IDLE')}, phase '{rover.get('phase', 'idle')}'. "
                    f"LiDAR scans: {rover.get('scanCount', 0)}, simulated preparation {bridge_state.get('batchPct', 0):.0f}%, "
                    f"virtual dispensing {bridge_state.get('dosePct', 0):.0f}%."
                )
        elif topic in AGRONOMY_KB:
            reply = AGRONOMY_KB[topic][lang]
        else:
            if lang == "kn":
                reply = (
                    "ನಾನು ಕಣ್ಮಣಿ, ನಿಮ್ಮ ಕೃಷಿ ರೋಬೋಟಿಕ್ಸ್ ಮತ್ತು ಬೆಳೆ ಆರೋಗ್ಯ ಸಹಾಯಕಿ. ಟೊಮೆಟೊ ಬೆಳೆ ರೋಗಗಳು "
                    "(ಆರಂಭಿಕ ಬ್ಲೈಟ್, ತಡವಾದ ಬ್ಲೈಟ್, ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಚುಕ್ಕೆ), ಮಣ್ಣಿನ ಆರೋಗ್ಯ, ಹನಿ ನೀರಾವರಿ, "
                    "ಹವಾಮಾನ ಸಿದ್ಧತೆ, ರೋವರ್ ಸ್ಥಿತಿ ಅಥವಾ ಕ್ಲಾಸಿಕಲ್ ಮತ್ತು ಕ್ವಾಂಟಮ್ ಮಾದರಿಯ ನಿರ್ಧಾರಗಳ ಬಗ್ಗೆ "
                    "ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ."
                )
            else:
                reply = (
                    "I am Kanmani, your agricultural robotics and QML crop advisor. Ask me about tomato diseases "
                    "(Early Blight, Late Blight, Bacterial Spot), soil health and NPK balance, drip irrigation, "
                    "weather preparation, live Gazebo rover telemetry, or how the Classical ResNet18 and 4-qubit "
                    "Quantum VQC models analyzed the active leaf sample."
                )

    action_block = {
        "state": stage,
        "voice": voice,
        "lang": lang,
        "disease": disease_code,
        "action": "ADVISE_FARMER_LOCKED_LANG",
    }
    return KanmaniChatResponse(
        reply=reply,
        spokenText=to_tts_plain_text(reply),
        lang=lang,
        voice=voice,
        persona=persona,
        source=source,
        topic=topic,
        qmlContextUsed=bool(pred or topic == "qml_explain"),
        actionBlock=action_block,
    )
