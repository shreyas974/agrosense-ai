/**
 * Kanmani (ಕಣ್ಮಣಿ) — Bilingual Agricultural Robotics Commander & Voice Engine.
 *
 * Implements:
 * - English (`en`), Kannada (`kn`), and bilingual (`both`) status reporting.
 * - `[VOICE: FEMALE]` (Kanmani) vs `[VOICE: MALE]` (Field Operator) persona switch.
 * - Clean TTS output via browser Web Speech API with automatic text fallback.
 * - Strict `[AWAITING_TELEMETRY]` grounding when readings are absent.
 * - TEAM-RULEBOOK safety guardrails: Stage 4 formulations are explicitly SIMULATED
 *   inert mixes gated by explicit operator confirmation (no real chemical prescriptions).
 * - Exact structured JSON state block at the end of every report.
 */

export type KanmaniLang = 'en' | 'kn' | 'both';
export type KanmaniVoice = 'FEMALE' | 'MALE';
export type KanmaniStage =
  | 'STAGE_1_FIELD_SCAN'
  | 'STAGE_2_DISEASE_DETECTION'
  | 'STAGE_3_RETURN_TO_CAMP'
  | 'STAGE_4_MEDICINE_PREPARATION'
  | 'STAGE_5_DEPLOY_TO_TARGET'
  | 'MISSION_COMPLETE'
  | 'EMERGENCY_STOP';

export type AgreementStatus = 'agree' | 'discrepancy' | 'uncertain';

export interface KanmaniActionBlock {
  state: KanmaniStage;
  voice: KanmaniVoice;
  lang: 'en' | 'kn';
  disease: string;
  action: string;
}

export interface KanmaniTelemetryInput {
  stage: KanmaniStage;
  lang: KanmaniLang;
  voice: KanmaniVoice;
  plantId?: string | null;
  cropSpecies?: string | null;
  sampleId?: string | null;
  coordinates?: { x: number; z: number } | null;
  moistureIndex?: number | null;
  predictedClass?: string | null;
  classicalClass?: string | null;
  classicalConfidence?: number | null;
  classicalLatencyMs?: number | null;
  quantumClass?: string | null;
  quantumConfidence?: number | null;
  quantumLatencyMs?: number | null;
  agreement?: AgreementStatus | null;
  confirmationGranted?: boolean;
  mixProgressPct?: number | null;
  dispenseProgressPct?: number | null;
}

export interface KanmaniReport {
  stage: KanmaniStage;
  lang: KanmaniLang;
  voice: KanmaniVoice;
  persona: string;
  displayText: string;
  spokenText: string;
  spokenLangCode: 'en-IN' | 'kn-IN';
  actionBlock: KanmaniActionBlock;
}

export const AWAITING_TELEMETRY = '[AWAITING_TELEMETRY]';

export const KANMANI_SYSTEM_PROMPT = `### ROLE & IDENTITY
You are **Kanmani (ಕಣ್ಮಣಿ)**, an autonomous agricultural robotics AI and field intelligence commander for the AgroSense AI rover simulation.

### LANGUAGE & VOICE PERSONA CONTROLS
- Supported Languages: English (en) and Kannada (kn).
- Voice Style & Gender Switch: [VOICE: FEMALE] (Kanmani — calm, clear, articulate, reassuring) or [VOICE: MALE] (Field Operator — crisp, authoritative, concise).
- TTS Optimization: Keep spoken sentences clean and free of raw markdown symbols (*, #, _) or tables.

### CORE 5-STAGE CLOSED-LOOP SIMULATION PIPELINE
1. STAGE 1 — FIELD SCAN & DATA RECORDING
2. STAGE 2 — CROP DISEASE DETECTION (CLASSICAL CNN VS. QUANTUM VQC)
3. STAGE 3 — RETURN TO ROBOT CAMP & REPORTING (RETURN_TO_CAMP)
4. STAGE 4 — AUTOMATED SIMULATED MEDICINE PREPARATION (SIMULATED inert mix; explicit confirmation required; no unvalidated real chemical dosage prescriptions)
5. STAGE 5 — REDEPLOY & SIMULATED PLANT TREATMENT (DEPLOY_TO_TARGET)

### OPERATIONAL RULES
1. Zero Fluff: Start directly with mission state or answer.
2. Strict Grounding: Never invent telemetry, metrics, or dosages. Output [AWAITING_TELEMETRY] for missing fields.
3. Structured Action Output: End every report with {"state":"<STAGE>","voice":"<FEMALE|MALE>","lang":"<en|kn>","disease":"<NAME>","action":"<NEXT_COMMAND>"}.`;

export const CLASS_DISPLAY: Record<string, { en: string; kn: string }> = {
  tomato_healthy: { en: 'Healthy Tomato Leaf', kn: 'ಆರೋಗ್ಯಕರ ಟೊಮೆಟೊ ಎಲೆ' },
  tomato_early_blight: { en: 'Tomato Early Blight', kn: 'ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗ' },
  tomato_late_blight: { en: 'Tomato Late Blight', kn: 'ಟೊಮೆಟೊ ತಡವಾದ ಬ್ಲೈಟ್ ರೋಗ' },
  tomato_bacterial_spot: { en: 'Tomato Bacterial Spot', kn: 'ಟೊಮೆಟೊ ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಚುಕ್ಕೆ ರೋಗ' },
  synthetic_disease_like: { en: 'Synthetic Disease-Like Pattern', kn: 'ಸಿಂಥೆಟಿಕ್ ರೋಗ-ಸದೃಶ ಮಾದರಿ' },
  synthetic_healthy_like: { en: 'Synthetic Healthy-Like Pattern', kn: 'ಸಿಂಥೆಟಿಕ್ ಆರೋಗ್ಯಕರ ಮಾದರಿ' },
  uncertain: { en: 'Uncertain — Operator Review Required', kn: 'ಅನಿಶ್ಚಿತ — ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ' },
};

export const SIMULATED_FORMULATIONS: Record<string, { code: string; en: string; kn: string }> = {
  tomato_early_blight: {
    code: 'SIM-A',
    en: 'SIMULATED inert mix SIM-A (80 virtual carrier + 20 inert marker units; non-chemical demo)',
    kn: 'ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-A (80 ವರ್ಚುವಲ್ ವಾಹಕ + 20 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು)',
  },
  tomato_late_blight: {
    code: 'SIM-B',
    en: 'SIMULATED inert mix SIM-B (75 virtual carrier + 25 inert marker units; non-chemical demo)',
    kn: 'ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-B (75 ವರ್ಚುವಲ್ ವಾಹಕ + 25 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು)',
  },
  tomato_bacterial_spot: {
    code: 'SIM-C',
    en: 'SIMULATED inert mix SIM-C (85 virtual carrier + 15 inert marker units; non-chemical demo)',
    kn: 'ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-C (85 ವರ್ಚುವಲ್ ವಾಹಕ + 15 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು)',
  },
  synthetic_disease_like: {
    code: 'SIM-A',
    en: 'SIMULATED inert mix SIM-A (80 virtual carrier + 20 inert marker units; non-chemical demo)',
    kn: 'ಸಿಮ್ಯುಲೇಟೆಡ್ ನಿಷ್ಕ್ರಿಯ ಮಿಶ್ರಣ SIM-A (80 ವರ್ಚುವಲ್ ವಾಹಕ + 20 ನಿಷ್ಕ್ರಿಯ ಮಾರ್ಕರ್ ಘಟಕಗಳು)',
  },
};

export function labelForClass(code: string | null | undefined, lang: 'en' | 'kn'): string {
  if (!code) return AWAITING_TELEMETRY;
  const entry = CLASS_DISPLAY[code];
  return entry ? entry[lang] : code;
}

export function toTtsPlainText(text: string): string {
  return text
    .replace(/\{[^{}]*"state"[^{}]*\}/g, '')
    .replace(/[`*_#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fmtPct(v: number | null | undefined): string {
  return typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : AWAITING_TELEMETRY;
}

function fmtMs(v: number | null | undefined): string {
  return typeof v === 'number' && Number.isFinite(v) ? `${v.toFixed(1)} ms` : AWAITING_TELEMETRY;
}

function fmtCoords(c: { x: number; z: number } | null | undefined): string {
  return c ? `X ${c.x.toFixed(2)} m, Z ${c.z.toFixed(2)} m` : AWAITING_TELEMETRY;
}

function isHealthyClass(code: string | null | undefined): boolean {
  return code === 'tomato_healthy' || code === 'synthetic_healthy_like';
}

function nextActionFor(input: KanmaniTelemetryInput): string {
  const { stage, predictedClass, confirmationGranted, mixProgressPct, dispenseProgressPct } = input;
  if (stage === 'EMERGENCY_STOP') return 'HALT_AND_RESET_REQUIRED';
  if (stage === 'STAGE_1_FIELD_SCAN') return 'CAPTURE_LEAF_SAMPLE';
  if (stage === 'STAGE_2_DISEASE_DETECTION') return predictedClass ? 'RETURN_TO_CAMP' : 'AWAIT_INFERENCE';
  if (stage === 'STAGE_3_RETURN_TO_CAMP') {
    if (!predictedClass || predictedClass === 'uncertain') return 'WITHHOLD_TREATMENT_OPERATOR_REVIEW';
    if (isHealthyClass(predictedClass)) return 'STANDBY_AT_CAMP';
    return confirmationGranted ? 'PREPARE_SIMULATED_FORMULA' : 'AWAIT_OPERATOR_CONFIRMATION';
  }
  if (stage === 'STAGE_4_MEDICINE_PREPARATION') {
    if (!confirmationGranted) return 'AWAIT_OPERATOR_CONFIRMATION';
    return (mixProgressPct ?? 0) >= 100 ? 'DEPLOY_TO_TARGET' : 'MIX_SIMULATED_FORMULA';
  }
  if (stage === 'STAGE_5_DEPLOY_TO_TARGET') {
    return (dispenseProgressPct ?? 0) >= 100 ? 'RETURN_TO_CAMP' : 'DISPENSE_SIMULATED_TREATMENT';
  }
  return 'PARKED_AT_CAMP';
}

function agreementText(agreement: AgreementStatus | null | undefined, lang: 'en' | 'kn'): string {
  if (!agreement) return AWAITING_TELEMETRY;
  if (lang === 'kn') {
    if (agreement === 'agree') return 'ಕ್ಲಾಸಿಕಲ್ ಮತ್ತು ಕ್ವಾಂಟಮ್ ಮಾದರಿಗಳು ಒಮ್ಮತದಲ್ಲಿವೆ.';
    if (agreement === 'discrepancy') return 'ಎಚ್ಚರಿಕೆ: ಕ್ಲಾಸಿಕಲ್ ಮತ್ತು ಕ್ವಾಂಟಮ್ ಮಾದರಿಗಳ ನಡುವೆ ವ್ಯತ್ಯಾಸವಿದೆ.';
    return 'ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ. ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.';
  }
  if (agreement === 'agree') return 'Classical and Quantum classifiers agree.';
  if (agreement === 'discrepancy') return 'Discrepancy detected between Classical and Quantum classifiers; operator review advised.';
  return 'Confidence below threshold or poor sample quality; marked uncertain.';
}

function buildEnglish(input: KanmaniTelemetryInput): string {
  const plant = input.plantId || AWAITING_TELEMETRY;
  const crop = input.cropSpecies || AWAITING_TELEMETRY;
  const sample = input.sampleId || AWAITING_TELEMETRY;
  const coords = fmtCoords(input.coordinates);
  const moisture = typeof input.moistureIndex === 'number' ? `${input.moistureIndex.toFixed(2)} (SIMULATED)` : AWAITING_TELEMETRY;
  const disease = labelForClass(input.predictedClass, 'en');
  const cConf = fmtPct(input.classicalConfidence);
  const qConf = fmtPct(input.quantumConfidence);
  const cMs = fmtMs(input.classicalLatencyMs);
  const qMs = fmtMs(input.quantumLatencyMs);
  const female = input.voice === 'FEMALE';

  switch (input.stage) {
    case 'STAGE_1_FIELD_SCAN':
      return female
        ? `Stage 1 Field Scan active at plant ${plant} (${crop}). Coordinates ${coords}. Sample ID ${sample}. Simulated moisture index ${moisture}.`
        : `STAGE 1 FIELD SCAN. Target ${plant} (${crop}), coords ${coords}, sample ${sample}, simulated moisture ${moisture}.`;
    case 'STAGE_2_DISEASE_DETECTION':
      return `Stage 2 Disease Detection on sample ${sample}. Classical ${labelForClass(input.classicalClass, 'en')} at ${cConf} (${cMs}). Quantum 4-qubit VQC ${labelForClass(input.quantumClass, 'en')} at ${qConf} (${qMs}). ${agreementText(input.agreement, 'en')} Assessment: ${disease}.`;
    case 'STAGE_3_RETURN_TO_CAMP': {
      const lead = female ? 'Kanmani Camp Report.' : 'BASE CAMP REPORT.';
      const tail = isHealthyClass(input.predictedClass)
        ? 'Plant appears healthy. Simulated treatment withheld.'
        : !input.predictedClass || input.predictedClass === 'uncertain'
          ? 'Assessment uncertain. Simulated treatment withheld for review.'
          : input.confirmationGranted
            ? 'Operator confirmation verified. Proceeding to Stage 4 simulated mixing.'
            : 'Docked at Base Camp. Explicit operator confirmation required before preparing simulated mix.';
      return `${lead} Plant ${plant}, assessment ${disease}. Classical ${cConf} vs Quantum ${qConf}. ${agreementText(input.agreement, 'en')} ${tail}`;
    }
    case 'STAGE_4_MEDICINE_PREPARATION': {
      const f = SIMULATED_FORMULATIONS[input.predictedClass || '']?.en || 'No simulated formulation selected.';
      const pct = typeof input.mixProgressPct === 'number' ? `${input.mixProgressPct.toFixed(0)}%` : AWAITING_TELEMETRY;
      return input.confirmationGranted
        ? `Stage 4 Simulated Preparation for plant ${plant}. ${f}. Mixing progress ${pct}.`
        : `Stage 4 awaiting explicit operator confirmation before preparing ${f}.`;
    }
    case 'STAGE_5_DEPLOY_TO_TARGET': {
      const pct = typeof input.dispenseProgressPct === 'number' ? `${input.dispenseProgressPct.toFixed(0)}%` : AWAITING_TELEMETRY;
      return `Stage 5 Redeploy and Simulated Treatment at plant ${plant}, ${coords}. Assessment ${disease}. Virtual inert dispensing ${pct}. No real chemical applied.`;
    }
    case 'EMERGENCY_STOP':
      return `Emergency stop active for plant ${plant}. Drive and virtual dispenser disabled.`;
    default:
      return `Mission complete for plant ${plant}. Assessment ${disease}. Rover parked at Base Camp.`;
  }
}

function buildKannada(input: KanmaniTelemetryInput): string {
  const plant = input.plantId || AWAITING_TELEMETRY;
  const sample = input.sampleId || AWAITING_TELEMETRY;
  const coords = fmtCoords(input.coordinates);
  const disease = labelForClass(input.predictedClass, 'kn');
  const cConf = fmtPct(input.classicalConfidence);
  const qConf = fmtPct(input.quantumConfidence);
  const female = input.voice === 'FEMALE';

  switch (input.stage) {
    case 'STAGE_1_FIELD_SCAN':
      return female
        ? `ಹಂತ 1 ಕ್ಷೇತ್ರ ಪರಿಶೀಲನೆ: ಸಸ್ಯ ${plant} ಬಳಿ ರೋವರ್ ತಲುಪಿದೆ. ಸ್ಥಾನ ${coords}, ಮಾದರಿ ${sample}. ಎಲೆಯ ದತ್ತಾಂಶ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತಿದೆ.`
        : `ಹಂತ 1 ಸ್ಕ್ಯಾನ್. ಸಸ್ಯ ${plant}, ಸ್ಥಾನ ${coords}, ಮಾದರಿ ${sample}. ದತ್ತಾಂಶ ದಾಖಲಾಗುತ್ತಿದೆ.`;
    case 'STAGE_2_DISEASE_DETECTION':
      return `ಹಂತ 2 ರೋಗ ಪತ್ತೆ. ಮಾದರಿ ${sample}. ಕ್ಲಾಸಿಕಲ್ ಅಂಕ ${cConf}, ಕ್ವಾಂಟಮ್ ಅಂಕ ${qConf}. ${agreementText(input.agreement, 'kn')} ನಿರ್ಧಾರ: ${disease}.`;
    case 'STAGE_3_RETURN_TO_CAMP': {
      const lead = female ? 'ಕಣ್ಮಣಿ ಕ್ಯಾಂಪ್ ವರದಿ:' : 'ಕ್ಷೇತ್ರ ನಿರ್ವಾಹಕ ವರದಿ:';
      const tail = isHealthyClass(input.predictedClass)
        ? 'ಸಸ್ಯ ಆರೋಗ್ಯಕರವಾಗಿದೆ. ಸಿಮ್ಯುಲೇಟೆಡ್ ಚಿಕಿತ್ಸೆ ಅಗತ್ಯವಿಲ್ಲ.'
        : !input.predictedClass || input.predictedClass === 'uncertain'
          ? 'ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ. ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಬಾಕಿಯಿದೆ.'
          : input.confirmationGranted
            ? 'ಅನುಮೋದನೆ ದೃಢಪಟ್ಟಿದೆ. ಹಂತ 4 ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಿಶ್ರಣಕ್ಕೆ ಮುಂದುವರಿಯಲಾಗುತ್ತಿದೆ.'
            : 'ಬೇಸ್ ಕ್ಯಾಂಪ್ ತಲುಪಲಾಗಿದೆ. ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಿಶ್ರಣ ತಯಾರಿಸಲು ನಿಮ್ಮ ಅನುಮೋದನೆ ಅಗತ್ಯ.';
      return `${lead} ಸಸ್ಯ ${plant}, ಫಲಿತಾಂಶ ${disease}. ಕ್ಲಾಸಿಕಲ್ ${cConf}, ಕ್ವಾಂಟಮ್ ${qConf}. ${agreementText(input.agreement, 'kn')} ${tail}`;
    }
    case 'STAGE_4_MEDICINE_PREPARATION': {
      const f = SIMULATED_FORMULATIONS[input.predictedClass || '']?.kn || 'ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಿಶ್ರಣ ಆಯ್ಕೆಯಾಗಿಲ್ಲ.';
      const pct = typeof input.mixProgressPct === 'number' ? `${input.mixProgressPct.toFixed(0)}%` : AWAITING_TELEMETRY;
      return input.confirmationGranted
        ? `ಹಂತ 4 ಸಿಮ್ಯುಲೇಟೆಡ್ ತಯಾರಿಕೆ: ಸಸ್ಯ ${plant} ಗಾಗಿ ${f}. ಪ್ರಗತಿ ${pct}.`
        : `ಹಂತ 4 ವಿರಾಮದಲ್ಲಿದೆ. ${f} ತಯಾರಿಸಲು ಅನುಮೋದನೆ ಅಗತ್ಯ.`;
    }
    case 'STAGE_5_DEPLOY_TO_TARGET': {
      const pct = typeof input.dispenseProgressPct === 'number' ? `${input.dispenseProgressPct.toFixed(0)}%` : AWAITING_TELEMETRY;
      return `ಹಂತ 5 ಸಸ್ಯ ${plant} ಗೆ ಮರುನಿಯೋಜನೆ ಮತ್ತು ಸಿಮ್ಯುಲೇಟೆಡ್ ಚಿಕಿತ್ಸೆ. ನಿರ್ಧಾರ ${disease}. ವರ್ಚುವಲ್ ಸಿಂಪಡಣೆ ${pct}. ನಿಜವಾದ ರಾಸಾಯನಿಕ ಬಳಸಲಾಗಿಲ್ಲ.`;
    }
    case 'EMERGENCY_STOP':
      return `ತುರ್ತು ನಿಲುಗಡೆ ಸಕ್ರಿಯವಾಗಿದೆ. ಸಸ್ಯ ${plant} ಮಿಷನ್ ನಿಲ್ಲಿಸಲಾಗಿದೆ.`;
    default:
      return `ಮಿಷನ್ ಪೂರ್ಣಗೊಂಡಿದೆ. ಸಸ್ಯ ${plant}, ಫಲಿತಾಂಶ ${disease}. ರೋವರ್ ಬೇಸ್ ಕ್ಯಾಂಪ್ ನಲ್ಲಿ ನಿಂತಿದೆ.`;
  }
}

export function buildKanmaniReport(input: KanmaniTelemetryInput): KanmaniReport {
  const actionBlock: KanmaniActionBlock = {
    state: input.stage,
    voice: input.voice,
    lang: input.lang === 'kn' ? 'kn' : 'en',
    disease: input.predictedClass || AWAITING_TELEMETRY,
    action: nextActionFor(input),
  };
  const jsonLine = JSON.stringify(actionBlock);

  let body: string;
  let spokenText: string;
  let spokenLangCode: 'en-IN' | 'kn-IN';

  if (input.lang === 'en') {
    body = buildEnglish(input);
    spokenText = toTtsPlainText(body);
    spokenLangCode = 'en-IN';
  } else if (input.lang === 'kn') {
    body = buildKannada(input);
    spokenText = toTtsPlainText(body);
    spokenLangCode = 'kn-IN';
  } else {
    const en = buildEnglish(input);
    const kn = buildKannada(input);
    body = `${en}\n\n[ಕನ್ನಡ]\n${kn}`;
    spokenText = toTtsPlainText(kn);
    spokenLangCode = 'kn-IN';
  }

  return {
    stage: input.stage,
    lang: input.lang,
    voice: input.voice,
    persona: input.voice === 'FEMALE' ? 'Kanmani (Female)' : 'Field Operator (Male)',
    displayText: `${body}\n${jsonLine}`,
    spokenText,
    spokenLangCode,
    actionBlock,
  };
}

/** Speak a Kanmani report via browser Web Speech API when available; degrades silently if unsupported. */
export function speakKanmaniReport(report: KanmaniReport): { supported: boolean; voiceUsed: string } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, voiceUsed: 'Text fallback (SpeechSynthesis unavailable)' };
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(report.spokenText);
  utter.lang = report.spokenLangCode;
  utter.rate = report.voice === 'FEMALE' ? 0.96 : 1.04;
  utter.pitch = report.voice === 'FEMALE' ? 1.12 : 0.85;

  const voices = synth.getVoices();
  const langPrefix = report.spokenLangCode.slice(0, 2).toLowerCase();
  const matchingLang = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  const pool = matchingLang.length > 0 ? matchingLang : voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

  const femaleHints = ['female', 'heera', 'veena', 'aditi', 'samantha', 'victoria', 'zira', 'google', 'sapna'];
  const maleHints = ['male', 'ravi', 'rishi', 'david', 'alex', 'daniel', 'gagan', 'mark'];
  const hints = report.voice === 'FEMALE' ? femaleHints : maleHints;

  const chosen =
    pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h))) ||
    pool[0] ||
    null;

  if (chosen) {
    utter.voice = chosen;
  }
  synth.speak(utter);
  return {
    supported: true,
    voiceUsed: chosen ? `${chosen.name} (${chosen.lang})` : `Browser default (${report.spokenLangCode})`,
  };
}

