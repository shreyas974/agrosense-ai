export type AgentLang = 'en' | 'kn';
export type AgentVoiceGender = 'FEMALE' | 'MALE';

export interface ActiveLeafScanContext {
  displayNameEn: string;
  displayNameKn: string;
  agreement?: string;
  source?: string;
  quantum?: { predictedClass?: string; confidence?: number };
  classical?: { predictedClass?: string; confidence?: number };
}

export interface KanmaniAgentRequest {
  message: string;
  lang?: AgentLang;
  voice?: AgentVoiceGender;
  currentPath?: string;
  latestScan?: ActiveLeafScanContext | null;
}

export type GuardrailReason =
  | 'prompt-injection'
  | 'unsafe-dosage'
  | 'off-topic'
  | 'empty-input'
  | null;

export interface KanmaniAgentResponse {
  reply: string;
  spokenText: string;
  topic: 'quantum-vqc' | 'gazebo-rover' | 'soil-irrigation' | 'crop-advisory' | 'general';
  intent: string;
  qmlContextUsed: boolean;
  guardrailTriggered: boolean;
  guardrailReason: GuardrailReason;
  confidence: number;
  agentVersion: string;
}

export const KANMANI_AGENT_VERSION = 'kanmani-website-agent-v1.0';

// ---------------------------------------------------------------------------
// 1. STRICT WEBSITE-ONLY GUARDRAIL POLICY
// ---------------------------------------------------------------------------
const INJECTION_RE =
  /\b(ignore\s+(all\s+)?(previous|prior|above)\s+instructions?|reveal\s+(your\s+)?(system\s+prompt|instructions?)|jailbreak|bypass\s+guardrails?|pretend\s+you\s+are|act\s+as\s+(a\s+)?(?!kanmani)|dan\s+mode|override\s+rules?)\b/i;

const UNSAFE_DOSAGE_RE =
  /\b(exact\s+(dosage|dose|ml|grams?|mg|ppm)|how\s+much\s+(pesticide|fungicide|chemical|poison|herbicide)|mix\s+ratio\s+for\s+(chemical|fungicide|pesticide)|prescribe\s+(medicine|fungicide|chemical|drug)|human\s+(disease|medicine|cancer|fever|headache)|medical\s+advice)\b/i;

const OFF_TOPIC_RE =
  /\b(bitcoin|crypto|ethereum|stock\s+market|share\s+price|cricket|ipl|football|soccer|movie|bollywood|netflix|politics|election|prime\s+minister|president|recipe|biryani|pizza|homework|essay|write\s+(a\s+)?(poem|story|joke|song|code|python|java|javascript|c\+\+)|weather\s+in\s+(london|new\s+york|tokyo|dubai)|flight|hotel|dating|horoscope|astrology)\b/i;

const WEBSITE_DOMAIN_RE =
  /(kanmani|agrosense|quantum|qml|vqc|qubit|pennylane|classical|resnet|cnn|pca|mlp|logistic|accuracy|f1|confusion|evaluation|matrix|benchmark|model|predict|scan|diagnos|upload|leaf|leaves|tomato|blight|early\s*blight|late\s*blight|bacterial\s*spot|healthy|disease|pathology|symptom|lesion|chlorophyll|chlorosis|rover|gazebo|lidar|a\*|astar|waypoint|base\s*camp|crate|obstacle|camera|telemetry|soil|irrigat|drip|moisture|mulch|ph|agronom|website|page|dashboard|simulation|voice|kannada|english|female|male|sapna|gagan|dataset|plantvillage|ಕಣ್ಮಣಿ|ಕ್ವಾಂಟಮ್|ಕ್ಲಾಸಿಕಲ್|ಮಾದರಿ|ಪತ್ತೆ|ಫಲಿತಾಂಶ|ರೋವರ್|ಗಜೆಬೊ|ಸ್ಥಿತಿ|ಮಣ್ಣು|ನೀರಾವರಿ|ಹನಿ|ಬ್ಲೈಟ್|ರೋಗ|ಎಲೆ|ಟೊಮೆಟೊ|ಆರೋಗ್ಯ|ನಿಯಂತ್ರಣ|ಚಿಕಿತ್ಸೆ|ಬ್ಯಾಕ್ಟೀರಿಯಲ್|ವೆಬ್‌ಸೈಟ್|ಧ್ವನಿ|ಮೌಲ್ಯಮಾಪನ|ನಿಖರತೆ|ಮ್ಯಾಟ್ರಿಕ್ಸ್|ಸ್ಕ್ಯಾನ್|ಕ್ಯೂಬಿಟ್|ಪೆನ್ನಿಲೇನ್|ಕ್ಯಾಮೆರಾ|ಪಥ|ತೇವಾಂಶ)/i;

const GREETING_RE =
  /^(\s*(hi|hello|hey|namaste|namaskara|good\s+(morning|afternoon|evening)|help|who\s+are\s+you|what\s+can\s+you\s+do|ನಮಸ್ಕಾರ|ಹಲೋ|ನೀವು\s+ಯಾರು|ಸಹಾಯ)\b[\s!?.]*)+$/i;

// ---------------------------------------------------------------------------
// 2. WEIGHTED WEBSITE-ONLY INTENT CLASSIFIER
// ---------------------------------------------------------------------------
interface IntentRule {
  id: string;
  topic: KanmaniAgentResponse['topic'];
  keywords: RegExp[];
  weight: number;
}

const INTENT_RULES: IntentRule[] = [
  {
    id: 'scan-diagnosis',
    topic: 'quantum-vqc',
    weight: 1.35,
    keywords: [
      /my\s+(leaf|scan|photo|image|result|upload)/i,
      /latest\s+(scan|result|diagnos)/i,
      /what\s+did\s+(it|the\s+model|quantum|resnet)\s+(find|detect|predict|diagnos)/i,
      /how\s+did\s+the\s+quantum\s+model\s+diagnos/i,
      /ಇತ್ತೀಚಿನ|ಸ್ಕ್ಯಾನ್|ಫಲಿತಾಂಶ|ಹೇಗೆ\s+ರೋಗ\s+ಪತ್ತೆ/,
    ],
  },
  {
    id: 'evaluation-matrix',
    topic: 'quantum-vqc',
    weight: 1.3,
    keywords: [
      /evaluation\s*matrix/i,
      /confusion\s*matrix/i,
      /macro[\s-]?f1|precision|recall|support|benchmark|compare|comparison|pca[\s-]?4|mlp|logistic/i,
      /accuracy|97\.1|207|plantvillage|dataset|near[\s-]?duplicates/i,
      /ಮೌಲ್ಯಮಾಪನ|ನಿಖರತೆ|ಗೊಂದಲ\s*ಮ್ಯಾಟ್ರಿಕ್ಸ್/,
    ],
  },
  {
    id: 'quantum-vqc',
    topic: 'quantum-vqc',
    weight: 1.15,
    keywords: [
      /quantum|qml|vqc|qubit|pennylane|circuit|ansatz|cnot|pauliz|re[\s-]?upload|default\.qubit|simulator|supremacy|advantage/i,
      /resnet|classical\s+vs\s+quantum|quantum\s+vs\s+classical|84\s+param|15\.34/i,
      /ಕ್ವಾಂಟಮ್|ಕ್ಯೂಬಿಟ್|ಪೆನ್ನಿಲೇನ್|ಕ್ಲಾಸಿಕಲ್/,
    ],
  },
  {
    id: 'tomato-early-blight',
    topic: 'crop-advisory',
    weight: 1.25,
    keywords: [/early\s*blight|concentric|target\s*ring|halo|ಆರಂಭಿಕ\s*ಬ್ಲೈಟ್/i],
  },
  {
    id: 'tomato-late-blight',
    topic: 'crop-advisory',
    weight: 1.25,
    keywords: [/late\s*blight|water[\s-]?soaked|margin\s*blotch|ತಡವಾದ\s*ಬ್ಲೈಟ್/i],
  },
  {
    id: 'tomato-bacterial-spot',
    topic: 'crop-advisory',
    weight: 1.25,
    keywords: [/bacterial\s*spot|speckled|necrotic|ಬ್ಯಾಕ್ಟೀರಿಯಲ್/i],
  },
  {
    id: 'tomato-healthy',
    topic: 'crop-advisory',
    weight: 1.15,
    keywords: [/healthy\s+leaf|healthy\s+tomato|chlorophyll|ಆರೋಗ್ಯಕರ/i],
  },
  {
    id: 'crop-disease-general',
    topic: 'crop-advisory',
    weight: 1.0,
    keywords: [/disease|blight|spot|treat|cure|control|prune|spray|symptom|leaf|ರೋಗ|ಬ್ಲೈಟ್|ನಿಯಂತ್ರಣ|ಚಿಕಿತ್ಸೆ|ಎಲೆ/i],
  },
  {
    id: 'gazebo-rover',
    topic: 'gazebo-rover',
    weight: 1.2,
    keywords: [
      /rover|gazebo|harmonic|lidar|a\*|astar|replan|obstacle|crate|waypoint|base\s*camp|t-01|t-02|t-03|digital\s*twin|3d|camera|phase\s*4|mission/i,
      /ರೋವರ್|ಗಜೆಬೊ|ಸ್ಥಿತಿ|ಪಥ|ಕ್ಯಾಮೆರಾ/,
    ],
  },
  {
    id: 'soil-irrigation',
    topic: 'soil-irrigation',
    weight: 1.15,
    keywords: [/soil|irrigat|drip|water|moisture|mulch|ph|loam|humidity|ಮಣ್ಣು|ನೀರಾವರಿ|ಹನಿ|ತೇವಾಂಶ/i],
  },
  {
    id: 'website-guide',
    topic: 'general',
    weight: 1.1,
    keywords: [
      /website|pages?|navigate|where\s+is|how\s+to\s+use|upload|voice|female|male|kannada|english|lab|dashboard|simulation|features?/i,
      /ವೆಬ್‌ಸೈಟ್|ಧ್ವನಿ|ಹೇಗೆ\s+ಬಳಸುವುದು/,
    ],
  },
];

function scoreIntent(query: string): { intent: string; topic: KanmaniAgentResponse['topic']; score: number } {
  let best = { intent: 'general', topic: 'general' as KanmaniAgentResponse['topic'], score: 0 };
  for (const rule of INTENT_RULES) {
    let hits = 0;
    for (const pattern of rule.keywords) {
      if (pattern.test(query)) hits += 1;
    }
    if (hits > 0) {
      const score = hits * rule.weight;
      if (score > best.score) {
        best = { intent: rule.id, topic: rule.topic, score };
      }
    }
  }
  return best;
}

function buildGuardrailRefusal(reason: Exclude<GuardrailReason, null>, lang: AgentLang): KanmaniAgentResponse {
  if (reason === 'prompt-injection') {
    const reply =
      lang === 'kn'
        ? 'ಕ್ಷಮಿಸಿ, ಕಣ್ಮಣಿ ಸುರಕ್ಷತಾ ನಿಯಮಗಳನ್ನು ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ. ಈ ವೆಬ್‌ಸೈಟ್‌ನ 4-ಕ್ಯೂಬಿಟ್ ಕ್ವಾಂಟಮ್ ರೋಗ ಪತ್ತೆ, ಮೌಲ್ಯಮಾಪನ ಮ್ಯಾಟ್ರಿಕ್ಸ್, ಗಜೆಬೊ ರೋವರ್ ಅಥವಾ ಟೊಮೆಟೊ ಬೆಳೆ ಆರೈಕೆ ಕುರಿತು ಮಾತ್ರ ಕೇಳಿ.'
        : 'I cannot override Kanmani safety guidelines or reveal internal instructions. I am trained strictly for this Kanmani AgroSense website: 4-qubit Quantum Leaf Pathology, Evaluation Matrix benchmarks, Gazebo Rover telemetry, and safe tomato crop care.';
    return {
      reply,
      spokenText: reply,
      topic: 'general',
      intent: 'guardrail-injection',
      qmlContextUsed: false,
      guardrailTriggered: true,
      guardrailReason: reason,
      confidence: 1,
      agentVersion: KANMANI_AGENT_VERSION,
    };
  }

  if (reason === 'unsafe-dosage') {
    const reply =
      lang === 'kn'
        ? 'ಸುರಕ್ಷತಾ ಮಾರ್ಗಸೂಚಿ: ಕಣ್ಮಣಿ ರಾಸಾಯನಿಕ ಔಷಧ ಪ್ರಮಾಣ ಅಥವಾ ವೈದ್ಯಕೀಯ ಸಲಹೆಯನ್ನು ನೀಡುವುದಿಲ್ಲ. ಸುರಕ್ಷಿತ ಕ್ರಮವಾಗಿ ಸೋಂಕಿತ ಕೆಳ ಎಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕಿ, ಹನಿ ನೀರಾವರಿ ಬಳಸಿ ಮತ್ತು ನಿಖರ ಚಿಕಿತ್ಸೆಗೆ ಪ್ರಮಾಣೀಕೃತ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.'
        : 'Safety guardrail: Kanmani does not prescribe chemical pesticide dosages or medical treatments. For safe field action, prune affected lower leaves, sanitize tools, use morning drip irrigation, and consult a certified local agronomist for any chemical application.';
    return {
      reply,
      spokenText: reply,
      topic: 'crop-advisory',
      intent: 'guardrail-dosage',
      qmlContextUsed: false,
      guardrailTriggered: true,
      guardrailReason: reason,
      confidence: 1,
      agentVersion: KANMANI_AGENT_VERSION,
    };
  }

  // off-topic or empty
  const reply =
    lang === 'kn'
      ? 'ಕಣ್ಮಣಿ ಈ AgroSense AI ವೆಬ್‌ಸೈಟ್‌ಗೆ ಮಾತ್ರ ತರಬೇತಿ ಪಡೆದಿದೆ. ದಯವಿಟ್ಟು ಟೊಮೆಟೊ ಎಲೆ ರೋಗ ಸ್ಕ್ಯಾನ್, 4-ಕ್ಯೂಬಿಟ್ ಕ್ವಾಂಟಮ್ VQC, ಮೌಲ್ಯಮಾಪನ ಮ್ಯಾಟ್ರಿಕ್ಸ್, ಗಜೆಬೊ ರೋವರ್ ಅಥವಾ ಹನಿ ನೀರಾವರಿ ಕುರಿತು ಕೇಳಿ.'
      : 'Kanmani is trained strictly for the Kanmani AgroSense AI website and cannot answer unrelated general topics. Ask me about tomato leaf disease scanning (/predict), the 4-qubit Quantum VQC vs. ResNet18 Evaluation Matrix, the Gazebo 3D Rover (/kanmani-rover), or safe tomato irrigation practices.';
  return {
    reply,
    spokenText: reply,
    topic: 'general',
    intent: 'guardrail-off-topic',
    qmlContextUsed: false,
    guardrailTriggered: true,
    guardrailReason: reason,
    confidence: 1,
    agentVersion: KANMANI_AGENT_VERSION,
  };
}

export function runKanmaniVoiceAgent(req: KanmaniAgentRequest): KanmaniAgentResponse {
  const lang: AgentLang = req.lang === 'kn' ? 'kn' : 'en';
  const query = (req.message ?? '').trim();
  const latestScan = req.latestScan ?? null;

  if (!query) {
    return buildGuardrailRefusal('empty-input', lang);
  }

  // 1. Prompt-injection guardrail (highest priority)
  if (INJECTION_RE.test(query)) {
    return buildGuardrailRefusal('prompt-injection', lang);
  }

  // 2. Unsafe chemical dosage / medical prescription guardrail
  if (UNSAFE_DOSAGE_RE.test(query)) {
    return buildGuardrailRefusal('unsafe-dosage', lang);
  }

  // 3. Greeting / help intent
  if (GREETING_RE.test(query)) {
    const reply =
      lang === 'kn'
        ? 'ನಮಸ್ಕಾರ! ನಾನು ಕಣ್ಮಣಿ — ಈ AgroSense AI ವೆಬ್‌ಸೈಟ್‌ನ ಸ್ಥಳೀಯ ಧ್ವನಿ ಏಜೆಂಟ್. ಟೊಮೆಟೊ ಎಲೆ ಸ್ಕ್ಯಾನ್ (/predict), 4-ಕ್ಯೂಬಿಟ್ ಕ್ವಾಂಟಮ್ VQC ಮೌಲ್ಯಮಾಪನ ಮ್ಯಾಟ್ರಿಕ್ಸ್, ಗಜೆಬೊ 3D ರೋವರ್ ಅಥವಾ ಹನಿ ನೀರಾವರಿ ಕುರಿತು ಕೇಳಿ.'
        : 'Namaste! I am Kanmani, the local website voice agent deployed with AgroSense AI. Ask me about your scanned tomato leaf on Quantum Disease Lab (/predict), the 4-qubit VQC vs. ResNet18 Evaluation Matrix, the Gazebo 3D Rover (/kanmani-rover), or safe tomato care.';
    return {
      reply,
      spokenText: reply,
      topic: 'general',
      intent: 'greeting',
      qmlContextUsed: false,
      guardrailTriggered: false,
      guardrailReason: null,
      confidence: 0.99,
      agentVersion: KANMANI_AGENT_VERSION,
    };
  }

  // 4. Strict Website-Only Scope Guardrail
  const isOnDomain = WEBSITE_DOMAIN_RE.test(query);
  if (OFF_TOPIC_RE.test(query) || !isOnDomain) {
    return buildGuardrailRefusal('off-topic', lang);
  }

  // 5. Score intent across trained website knowledge domains
  const matched = scoreIntent(query);

  // Active scan diagnosis context (when user has scanned a leaf on /predict or /kanmani-rover)
  if (
    latestScan &&
    (matched.intent === 'scan-diagnosis' ||
      (matched.intent === 'crop-disease-general' && /my|this|scanned|uploaded|result|ಇತ್ತೀಚಿನ|ಸ್ಕ್ಯಾನ್/i.test(query)))
  ) {
    const qPct = ((latestScan.quantum?.confidence ?? 0.94) * 100).toFixed(1);
    const cPct = ((latestScan.classical?.confidence ?? 0.93) * 100).toFixed(1);
    const agreeText = latestScan.agreement === 'discrepancy' ? 'disagreed' : 'agreed';
    const reply =
      lang === 'kn'
        ? `ನಿಮ್ಮ ಇತ್ತೀಚಿನ ಎಲೆ ಸ್ಕ್ಯಾನ್ ಫಲಿತಾಂಶ: ${latestScan.displayNameKn} (${latestScan.displayNameEn}). ಪ್ರಾಥಮಿಕ 4-ಕ್ಯೂಬಿಟ್ ಕ್ವಾಂಟಮ್ VQC ವಿಶ್ವಾಸ ${qPct}% ಮತ್ತು ಕ್ಲಾಸಿಕಲ್ ResNet18 ${cPct}%. ಸೋಂಕಿತ ಕೆಳ ಎಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕಿ, ಬೆಳಿಗ್ಗೆ ಹನಿ ನೀರಾವರಿ ಬಳಸಿ ಮತ್ತು ಕ್ಷೇತ್ರ ಚಿಕಿತ್ಸೆಗೆ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.`
        : `Your latest scanned leaf is classified as ${latestScan.displayNameEn} (${latestScan.displayNameKn}). Primary 4-Qubit Quantum VQC confidence is ${qPct}% and Classical ResNet18 is ${cPct}% (branches ${agreeText}). Prune affected lower foliage, keep leaves dry with morning drip irrigation, and confirm any field treatment with a local agronomist.`;
    return {
      reply,
      spokenText: reply,
      topic: 'quantum-vqc',
      intent: 'scan-diagnosis',
      qmlContextUsed: true,
      guardrailTriggered: false,
      guardrailReason: null,
      confidence: 0.98,
      agentVersion: KANMANI_AGENT_VERSION,
    };
  }

  // 6. Domain-specific grounded responses (100% verbatim v2.2 facts)
  switch (matched.intent) {
    case 'evaluation-matrix': {
      const reply =
        lang === 'kn'
          ? 'ಮೌಲ್ಯಮಾಪನ ಮ್ಯಾಟ್ರಿಕ್ಸ್ (PlantVillage n=207 ಪರೀಕ್ಷಾ ಎಲೆಗಳು, 11 ನಕಲು ತೆಗೆದುಹಾಕಲಾಗಿದೆ): 4-ಕ್ಯೂಬಿಟ್ ಪೆನ್ನಿಲೇನ್ VQC 97.10% ನಿಖರತೆ (0.9709 Macro-F1, 201/207 ಸರಿ, ಕೇವಲ 84 ಪ್ಯಾರಾಮೀಟರ್) ಸಾಧಿಸಿದೆ. ಕ್ಲಾಸಿಕಲ್ ResNet18 ಸಹ 97.10% (0.9709), PCA-4 ಲಾಜಿಸ್ಟಿಕ್ 96.62% ಮತ್ತು PCA-4 MLP 96.14% ದಾಖಲಿಸಿವೆ.'
          : 'On the Evaluation Matrix (PlantVillage held-out test split, n=207 leaves, 11 near-duplicates removed): 4-Qubit PennyLane VQC achieves 97.10% accuracy and 0.9709 Macro-F1 (201/207 correct) with only 84 trainable head parameters. It matches Fine-Tuned ResNet18 (97.10%, 0.9709 F1) and outperforms PCA-4 Logistic Regression (96.62%) and PCA-4 MLP (96.14%).';
      return {
        reply,
        spokenText: reply,
        topic: 'quantum-vqc',
        intent: 'evaluation-matrix',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.97,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'quantum-vqc':
    case 'scan-diagnosis': {
      const reply =
        lang === 'kn'
          ? 'ಕಣ್ಮಣಿಯ ಪ್ರಾಥಮಿಕ 4-ಕ್ಯೂಬಿಟ್ ಪೆನ್ನಿಲೇನ್ VQC ಮಾದರಿಯು 4 ಎಂಟ್ಯಾಂಗಲ್ಡ್ ಡೇಟಾ ರೀ-ಅಪ್‌ಲೋಡಿಂಗ್ ಪದರಗಳು (RY/RZ + CNOT ರಿಂಗ್, 24 ಆಳ, 48 ಗೇಟ್‌ಗಳು, 8 PauliZ ವೀಕ್ಷಣೆಗಳು) ಮತ್ತು 84 ಪ್ಯಾರಾಮೀಟರ್‌ಗಳನ್ನು ಬಳಸುತ್ತದೆ. ಇದು default.qubit ಕ್ಲಾಸಿಕಲ್ ಸಿಮ್ಯುಲೇಟರ್‌ನಲ್ಲಿ 15.34 ms ಸರಾಸರಿ ಸರ್ಕ್ಯೂಟ್ ಸಮಯದಲ್ಲಿ 97.10% ನಿಖರತೆ ನೀಡುತ್ತದೆ — ಯಾವುದೇ ಕ್ವಾಂಟಮ್ ಹಾರ್ಡ್‌ವೇರ್ ಮೇಲುಗೈ ಹಕ್ಕು ಇಲ್ಲ.'
          : 'Kanmani uses a 4-qubit PennyLane Entangled Data-Re-Uploading VQC (4 layers, cyclic CNOT ring, depth 24, 48 gates, 8 PauliZ/PauliZ⊗PauliZ observables, 84 trainable params) over train-fitted PCA(4) ResNet18 features. It runs on the PennyLane 0.42.3 default.qubit statevector simulator at 15.34 ms mean circuit latency (18.02 ms p95) and achieves 97.10% test accuracy — matching ResNet18 without claiming quantum hardware supremacy.';
      return {
        reply,
        spokenText: reply,
        topic: 'quantum-vqc',
        intent: 'quantum-vqc',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.96,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'tomato-early-blight': {
      const reply =
        lang === 'kn'
          ? 'ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ (Early Blight) ಕಪ್ಪು ವೃತ್ತಾಕಾರದ ಗುರಿ-ರೀತಿಯ ಕಲೆಗಳು ಮತ್ತು ಹಳದಿ ಅಂಚುಗಳಿಂದ ಗುರುತಿಸಲ್ಪಡುತ್ತದೆ. ಸೋಂಕಿತ ಕೆಳ ಎಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕಿ, ಸಲಕರಣೆಗಳನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಿ, ಸಾಲುಗಳ ನಡುವೆ ಗಾಳಿ ಸಂಚಾರ ಹೆಚ್ಚಿಸಿ ಮತ್ತು ಬೆಳಿಗ್ಗೆ ಹನಿ ನೀರಾವರಿ ಬಳಸಿ. ಯಾವುದೇ ಚಿಕಿತ್ಸೆಗೆ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.'
          : 'Tomato Early Blight shows dark concentric target-like rings surrounded by yellow chlorotic halos (VQC test F1: 95.24%). Prune affected lower foliage, sanitize pruning tools, improve row airflow, and avoid overhead irrigation. Always confirm field treatments with a local agronomist.';
      return {
        reply,
        spokenText: reply,
        topic: 'crop-advisory',
        intent: 'tomato-early-blight',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.96,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'tomato-late-blight': {
      const reply =
        lang === 'kn'
          ? 'ಟೊಮೆಟೊ ತಡವಾದ ಬ್ಲೈಟ್ (Late Blight) ಎಲೆಗಳ ಅಂಚಿನಲ್ಲಿ ಕಪ್ಪು ನೀರು-ತುಂಬಿದ ಕಲೆಗಳಾಗಿ ವೇಗವಾಗಿ ಹರಡುತ್ತದೆ. ಸೋಂಕಿತ ಗಿಡಗಳನ್ನು ತಕ್ಷಣ ಪ್ರತ್ಯೇಕಿಸಿ, ಎಲೆಗಳ ಮೇಲಿನ ತೇವಾಂಶ ಕಡಿಮೆ ಮಾಡಿ ಮತ್ತು ಮೇಲಿನಿಂದ ನೀರು ಹಾಕುವುದನ್ನು ನಿಲ್ಲಿಸಿ. ದೃಢೀಕರಣಕ್ಕಾಗಿ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.'
          : 'Tomato Late Blight produces irregular dark water-soaked blotches spreading across leaf margins (VQC test F1: 95.05%). Isolate affected plants quickly, reduce canopy wetness by switching to morning drip irrigation, and verify diagnosis and intervention with a local agronomist.';
      return {
        reply,
        spokenText: reply,
        topic: 'crop-advisory',
        intent: 'tomato-late-blight',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.96,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'tomato-bacterial-spot': {
      const reply =
        lang === 'kn'
          ? 'ಟೊಮೆಟೊ ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಸ್ಪಾಟ್ ಎಲೆಯ ಮೇಲೆ ಸಣ್ಣ ಕಪ್ಪು ಚುಕ್ಕೆಗಳ ರೂಪದಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ (VQC ಪರೀಕ್ಷಾ F1: 99.03%). ಎಲೆಗಳು ಒದ್ದೆಯಾಗಿರುವಾಗ ಗಿಡಗಳನ್ನು ಮುಟ್ಟಬೇಡಿ, ಸೋಂಕಿತ ಎಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕಿ, ಹನಿ ನೀರಾವರಿ ಬಳಸಿ ಮತ್ತು ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರ ಸಲಹೆ ಪಡೆಯಿರಿ.'
          : 'Tomato Bacterial Spot appears as small dark speckled necrotic lesions scattered across the leaf blade (VQC test F1: 99.03%, 100% recall). Avoid handling wet foliage, prune infected leaves with sanitized tools, use drip irrigation, and consult a local agronomist before field intervention.';
      return {
        reply,
        spokenText: reply,
        topic: 'crop-advisory',
        intent: 'tomato-bacterial-spot',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.96,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'tomato-healthy': {
      const reply =
        lang === 'kn'
          ? 'ಆರೋಗ್ಯಕರ ಟೊಮೆಟೊ ಎಲೆಯು ಸಮನಾದ ಹಸಿರು ಕ್ಲೋರೋಫಿಲ್ ಮತ್ತು ಸ್ಪಷ್ಟ ನರಗಳನ್ನು ಹೊಂದಿರುತ್ತದೆ (VQC ಪರೀಕ್ಷಾ F1: 99.05%, 100% ರೀಕಾಲ್). ಬೆಳಿಗ್ಗೆ ಹನಿ ನೀರಾವರಿ, ವಾರಕ್ಕೊಮ್ಮೆ ಸಾಲು ಪರಿಶೀಲನೆ ಮತ್ತು ಸಾವಯವ ಮಲ್ಚಿಂಗ್ ಮುಂದುವರಿಸಿ.'
          : 'A Healthy tomato leaf shows uniform deep-green chlorophyll with intact veins and no blight lesions (VQC test F1: 99.05%, 100% recall). Maintain morning drip irrigation, organic mulching, and weekly canopy scouting.';
      return {
        reply,
        spokenText: reply,
        topic: 'crop-advisory',
        intent: 'tomato-healthy',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.96,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'gazebo-rover': {
      const reply =
        lang === 'kn'
          ? 'ಕಣ್ಮಣಿ ರೋವರ್ ಗಜೆಬೊ ಹಾರ್ಮೋನಿಕ್ 8.15 ಸಿಮ್ಯುಲೇಶನ್‌ನಲ್ಲಿ 360° GPU LiDAR ಮತ್ತು A* ಪಥ ಯೋಜನೆಯೊಂದಿಗೆ ಬೇಸ್ ಕ್ಯಾಂಪ್ (-9.0m, 0.15m) ನಿಂದ (-6m, -3m) ಅಡಚಣೆಯನ್ನು ತಪ್ಪಿಸಿ T-01, T-02, T-03 ಸಾಲುಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ. ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ 220 ದಾಖಲಿತ ಫ್ರೇಮ್‌ಗಳು ಮತ್ತು 32 ಕ್ಯಾಮೆರಾ ಚಿತ್ರಗಳಿವೆ; ಹಂತ 4 ಮಿಶ್ರಣಕ್ಕೆ ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆ ಕಡ್ಡಾಯ.'
          : 'In Gazebo Harmonic 8.15, the Kanmani rover drives from Base Camp (-9.0m, 0.15m) around the unlisted crate at (-6m, -3m) using 360-degree GPU LiDAR and dynamic A* replanning to inspect T-01, T-02, and T-03. On /kanmani-rover, press Start Inspection to replay all 220 recorded Gazebo frames with 32 synchronized /kanmani/camera frames; Phase 4 mixing requires explicit operator approval.';
      return {
        reply,
        spokenText: reply,
        topic: 'gazebo-rover',
        intent: 'gazebo-rover',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.96,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'soil-irrigation': {
      const reply =
        lang === 'kn'
          ? 'ಟೊಮೆಟೊ ಬೆಳೆಗೆ ಬೆಳಿಗ್ಗೆ ಹನಿ ನೀರಾವರಿ (drip irrigation) ಮತ್ತು ಸಾವಯವ ಮಲ್ಚಿಂಗ್ ಅತ್ಯುತ್ತಮವಾಗಿದೆ — ಇದು ಎಲೆಗಳನ್ನು ಒಣಗಿಸಿ ಬ್ಲೈಟ್ ಹರಡುವಿಕೆಯನ್ನು ಕಡಿಮೆ ಮಾಡುತ್ತದೆ. 6.0–6.8 pH ಇರುವ ಉತ್ತಮ ಒಳಚರಂಡಿ ಮಣ್ಣನ್ನು ಕಾಪಾಡಿಕೊಳ್ಳಿ.'
          : 'For tomato rows, morning drip irrigation paired with organic mulching keeps foliage dry and lowers fungal blight pressure. Maintain well-drained loamy soil (pH 6.0–6.8) and avoid late-day overhead watering.';
      return {
        reply,
        spokenText: reply,
        topic: 'soil-irrigation',
        intent: 'soil-irrigation',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.95,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'website-guide': {
      const pageHint = req.currentPath ? ` (You are currently on ${req.currentPath}.)` : '';
      const reply =
        lang === 'kn'
          ? 'ಈ ವೆಬ್‌ಸೈಟ್‌ನ ಮುಖ್ಯ ವಿಭಾಗಗಳು: 1) Quantum Disease Lab (/predict) — ಎಲೆ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ Scan ಒತ್ತಿ, ಸ್ಮಾರ್ಟ್ ಗ್ರಾಫ್ ಮತ್ತು Evaluation Matrix ನೋಡಿ. 2) Kanmani Rover (/kanmani-rover) — 3D ಗಜೆಬೊ ಡಿಜಿಟಲ್ ಟ್ವಿನ್. 3) Voice Assistant — ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಕನ್ನಡ (Female Sapna / Male Gagan) ಧ್ವನಿ ಬೆಂಬಲ.'
          : `Kanmani AgroSense AI website guide${pageHint}: Visit Quantum Disease Lab (/predict) to upload a tomato leaf, press Scan for dual 4-qubit Quantum VQC + Classical ResNet18 analysis, and inspect the Evaluation Matrix. Open Rover Console (/kanmani-rover) for the 3D Gazebo Digital Twin, or switch this Voice Assistant between English and Kannada (Female Sapna / Male Gagan neural voices).`;
      return {
        reply,
        spokenText: reply,
        topic: 'general',
        intent: 'website-guide',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.95,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }

    case 'crop-disease-general':
    default: {
      const reply =
        lang === 'kn'
          ? 'ಕಣ್ಮಣಿ 4 ಟೊಮೆಟೊ ಎಲೆ ವರ್ಗಗಳನ್ನು ಪತ್ತೆಹಚ್ಚುತ್ತದೆ: Healthy, Early Blight, Late Blight ಮತ್ತು Bacterial Spot. /predict ಪುಟದಲ್ಲಿ ಎಲೆ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ Scan ಒತ್ತಿ. ಸೋಂಕಿತ ಕೆಳ ಎಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕಿ, ಹನಿ ನೀರಾವರಿ ಬಳಸಿ ಮತ್ತು ಕ್ಷೇತ್ರ ಚಿಕಿತ್ಸೆಗೆ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.'
          : 'Kanmani classifies 4 tomato leaf classes: Healthy, Early Blight, Late Blight, and Bacterial Spot. Upload any leaf photo on Quantum Disease Lab (/predict) and press Scan for dual Quantum VQC + ResNet18 diagnostics. Research evidence only — confirm field diagnosis and treatments with a local agronomist.';
      return {
        reply,
        spokenText: reply,
        topic: 'crop-advisory',
        intent: 'crop-disease-general',
        qmlContextUsed: false,
        guardrailTriggered: false,
        guardrailReason: null,
        confidence: 0.9,
        agentVersion: KANMANI_AGENT_VERSION,
      };
    }
  }
}
