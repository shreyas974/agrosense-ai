/**
 * Centralized Fixtures-First Schema & Deterministic Datasets
 * Autonomous Agri-Tech & Quantum-AI Crop Defense Dashboard
 * Zero live backend dependencies: all 6 system states, 3D coordinates,
 * FSM transitions, Quantum/Classical evidence, and voice transcripts are typed here.
 */

export type SystemStateMode =
  | 'ACTIVE'
  | 'LOADING'
  | 'EMPTY'
  | 'DENIED'
  | 'DISCONNECTED'
  | 'MODEL_UNAVAILABLE';

export type PlantHealthStatus = 'HEALTHY' | 'INFECTED' | 'TREATED';

export type RoverFSMPhase =
  | 'PATROLLING_AND_SCANNING'
  | 'DISEASE_DETECTED'
  | 'RETURNING_TO_CAMP'
  | 'SYNTHESIZING_MEDICINE'
  | 'DEPLOYING_TO_FIELD'
  | 'TREATING_PLANT';

export interface PlantRecord {
  id: string;
  label: string;
  cropType: string;
  row: number;
  col: number;
  x: number;
  z: number;
  status: PlantHealthStatus;
  disease: string;
  severity: 'None' | 'Moderate' | 'High';
  confidencePct: number;
  prescribedFormula: string;
  dosageMl: number;
  lastScanned: string;
}

export interface HardwareIndicator {
  id: string;
  label: string;
  status: 'NOMINAL' | 'DEGRADED' | 'OFFLINE';
  detail: string;
}

export interface RoverTelemetry {
  unitId: string;
  fsmPhase: RoverFSMPhase;
  coordinates: {
    x: number;
    z: number;
    lat: number;
    lng: number;
    row: number;
    col: number;
  };
  speedMs: number;
  batteryPct: number;
  medicineTankPct: number;
  tankCapacityMl: number;
  activeFormula: string;
  targetPlantId: string | null;
  hardwareHealth: HardwareIndicator[];
}

export interface ClassicalLayerWeight {
  layer: string;
  kernel: string;
  activationMean: number;
  featureMaps: number;
}

export interface QuantumQubitVector {
  qubit: string;
  thetaRad: number;
  phiRad: number;
  blochX: number;
  blochY: number;
  blochZ: number;
  excitedProbPct: number;
}

export interface EvidenceDataset {
  plantId: string;
  classical: {
    modelName: string;
    latencyMs: number;
    earlyDetectionAccuracyPct: number;
    confidencePct: number;
    featureDimensions: string;
    layers: ClassicalLayerWeight[];
  };
  quantum: {
    modelName: string;
    qpuBackend: string;
    latencyMs: number;
    earlyDetectionAccuracyPct: number;
    confidencePct: number;
    featureDimensions: string;
    entanglementEntropy: number;
    qubits: QuantumQubitVector[];
  };
  /** 6x6 normalized diagnostic heatmap values (0..1) over leaf lesion patch */
  leafHeatmap: number[][];
}

export interface MissionTimelineEvent {
  id: string;
  phase: RoverFSMPhase;
  title: string;
  detail: string;
  timestamp: string;
  status: 'COMPLETED' | 'ACTIVE' | 'PENDING';
}

export interface ConversationMessage {
  id: string;
  sender: 'system' | 'farmer';
  timestamp: string;
  transcript: string;
  audioCueLabel?: string;
  requiresAction?: boolean;
  actionTag?: string;
}

export interface SystemStateMetadata {
  mode: SystemStateMode;
  label: string;
  badgeColor: 'emerald' | 'cyan' | 'amber' | 'red';
  bannerTitle: string;
  bannerMessage: string;
}

export const BASE_CAMP_COORDS = {
  x: -8.5,
  z: -6.2,
  label: 'Base Camp Dispensary & Bio-Mixer',
};

export const FSM_SEQUENCE: RoverFSMPhase[] = [
  'PATROLLING_AND_SCANNING',
  'DISEASE_DETECTED',
  'RETURNING_TO_CAMP',
  'SYNTHESIZING_MEDICINE',
  'DEPLOYING_TO_FIELD',
  'TREATING_PLANT',
];

export const FSM_PHASE_LABELS: Record<RoverFSMPhase, string> = {
  PATROLLING_AND_SCANNING: 'Patrolling & Multispectral Scanning',
  DISEASE_DETECTED: 'Pathogen Signature Detected',
  RETURNING_TO_CAMP: 'Returning to Base Camp',
  SYNTHESIZING_MEDICINE: 'Synthesizing Targeted Bio-Formula',
  DEPLOYING_TO_FIELD: 'Deploying to Target Coordinates',
  TREATING_PLANT: 'Precision Micro-Mist Treatment',
};

export const SYSTEM_STATE_METADATA: Record<SystemStateMode, SystemStateMetadata> = {
  ACTIVE: {
    mode: 'ACTIVE',
    label: 'Active',
    badgeColor: 'emerald',
    bannerTitle: 'Autonomous Closed-Loop Defense Active',
    bannerMessage: 'Rover QR-07 synced with Quantum VQC & Base Camp Bio-Mixer.',
  },
  LOADING: {
    mode: 'LOADING',
    label: 'Loading',
    badgeColor: 'cyan',
    bannerTitle: 'Initializing Field Telemetry & QPU Calibration',
    bannerMessage: 'Syncing LiDAR point cloud, crop grid registry, and VQC state vectors...',
  },
  EMPTY: {
    mode: 'EMPTY',
    label: 'Empty',
    badgeColor: 'amber',
    bannerTitle: 'No Field Mapped or Active Defense Mission',
    bannerMessage: 'Import crop row coordinates or launch the deterministic sample defense mission.',
  },
  DENIED: {
    mode: 'DENIED',
    label: 'Denied',
    badgeColor: 'red',
    bannerTitle: 'Microphone & Audio Telemetry Permission Denied',
    bannerMessage:
      'Voice capture is blocked by browser permissions. Full text-input and quick-action button controls remain active.',
  },
  DISCONNECTED: {
    mode: 'DISCONNECTED',
    label: 'Disconnected',
    badgeColor: 'red',
    bannerTitle: 'Rover Telemetry Link Lost (Cached Snapshot)',
    bannerMessage:
      'Showing last-known coordinates for Rover QR-07 at Row 3, Col 5. Simulation frozen until link restores.',
  },
  MODEL_UNAVAILABLE: {
    mode: 'MODEL_UNAVAILABLE',
    label: 'QPU Offline',
    badgeColor: 'amber',
    bannerTitle: 'Quantum QPU Service Unavailable — Classical CNN Fallback Active',
    bannerMessage:
      'VQC quantum inference nodes are unreachable. Evidence & diagnosis degraded gracefully to Classical CNN.',
  },
};

/**
 * Deterministic 4x6 agricultural crop grid (24 plants).
 * Row 3, Plant 5 (P-R3C5) is the primary infected target for the closed-loop defense demo.
 */
export function createInitialPlantsFixture(): PlantRecord[] {
  const plants: PlantRecord[] = [];
  const rows = 4;
  const cols = 6;
  const xStart = -5.0;
  const xStep = 2.4;
  const zStart = -3.6;
  const zStep = 2.4;

  for (let r = 1; r <= rows; r += 1) {
    for (let c = 1; c <= cols; c += 1) {
      const id = `P-R${r}C${c}`;
      const x = Number((xStart + (c - 1) * xStep).toFixed(2));
      const z = Number((zStart + (r - 1) * zStep).toFixed(2));

      let status: PlantHealthStatus = 'HEALTHY';
      let disease = 'None — Chlorophyll Nominal';
      let severity: PlantRecord['severity'] = 'None';
      let confidencePct = 98.4;
      let prescribedFormula = 'None Required';
      let dosageMl = 0;

      if (r === 3 && c === 5) {
        status = 'INFECTED';
        disease = 'Early Blight (Alternaria solani)';
        severity = 'High';
        confidencePct = 96.8;
        prescribedFormula = 'Bio-Copper + Bacillus Q-14 Organic Mist';
        dosageMl = 45;
      } else if (r === 2 && c === 2) {
        status = 'INFECTED';
        disease = 'Powdery Mildew (Early Presymptomatic)';
        severity = 'Moderate';
        confidencePct = 92.1;
        prescribedFormula = 'Potassium Bicarbonate + Neem Micro-Emulsion';
        dosageMl = 30;
      } else if (r === 1 && c === 4) {
        status = 'TREATED';
        disease = 'Early Leaf Spot (Resolved)';
        severity = 'Moderate';
        confidencePct = 95.3;
        prescribedFormula = 'Azoxystrobin Bio-Shield 0.4%';
        dosageMl = 35;
      }

      plants.push({
        id,
        label: `Row ${r}, Plant ${c}`,
        cropType: r <= 2 ? 'Heirloom Tomato' : 'Sweet Bell Pepper',
        row: r,
        col: c,
        x,
        z,
        status,
        disease,
        severity,
        confidencePct,
        prescribedFormula,
        dosageMl,
        lastScanned: r === 3 && c === 5 ? '18:34:12' : '18:31:05',
      });
    }
  }

  return plants;
}

export const INITIAL_ROVER_FIXTURE: RoverTelemetry = {
  unitId: 'QR-07 AGRO-ROVER',
  fsmPhase: 'PATROLLING_AND_SCANNING',
  coordinates: {
    x: -2.6,
    z: 1.2,
    lat: 12.97184,
    lng: 77.59462,
    row: 3,
    col: 2,
  },
  speedMs: 1.2,
  batteryPct: 88,
  medicineTankPct: 74,
  tankCapacityMl: 2000,
  activeFormula: 'Standby Carrier Solution',
  targetPlantId: 'P-R3C5',
  hardwareHealth: [
    { id: 'lidar', label: '3D LiDAR SLAM', status: 'NOMINAL', detail: '40 Hz · 2 cm lock' },
    { id: 'qpu', label: 'Quantum Edge Link', status: 'NOMINAL', detail: '8-Qubit VQC · 38 ms' },
    { id: 'mixer', label: 'Base Bio-Mixer', status: 'NOMINAL', detail: 'Ready · 4 chambers' },
    { id: 'nozzle', label: 'Micro-Mist Array', status: 'NOMINAL', detail: '3.2 bar · Clean' },
  ],
};

export const EVIDENCE_FIXTURE: EvidenceDataset = {
  plantId: 'P-R3C5',
  classical: {
    modelName: 'ResNet-34 Leaf CNN (Classical)',
    latencyMs: 142,
    earlyDetectionAccuracyPct: 87.4,
    confidencePct: 88.6,
    featureDimensions: '512-D Spatial Activation',
    layers: [
      { layer: 'Conv2D-1 (Edges)', kernel: '7x7 · s2', activationMean: 0.64, featureMaps: 64 },
      { layer: 'Conv2D-2 (Chlorosis)', kernel: '3x3 · s1', activationMean: 0.72, featureMaps: 128 },
      { layer: 'Conv2D-3 (Lesion Rings)', kernel: '3x3 · s2', activationMean: 0.81, featureMaps: 256 },
      { layer: 'Dense Head (Blight)', kernel: 'GlobalPool', activationMean: 0.88, featureMaps: 512 },
    ],
  },
  quantum: {
    modelName: '8-Qubit Quantum VQC (ZZFeatureMap)',
    qpuBackend: 'AgroQPU-Sim 8Q · NISQ-Ready',
    latencyMs: 38,
    earlyDetectionAccuracyPct: 96.8,
    confidencePct: 96.8,
    featureDimensions: '256-D Entangled Hilbert Space',
    entanglementEntropy: 0.89,
    qubits: [
      { qubit: 'Q0 (NIR Band)', thetaRad: 1.12, phiRad: 0.64, blochX: 0.72, blochY: 0.54, blochZ: 0.43, excitedProbPct: 79 },
      { qubit: 'Q1 (Red-Edge)', thetaRad: 1.84, phiRad: 1.18, blochX: 0.37, blochY: 0.89, blochZ: -0.27, excitedProbPct: 88 },
      { qubit: 'Q2 (Chlorophyll)', thetaRad: 0.92, phiRad: 2.04, blochX: -0.36, blochY: 0.71, blochZ: 0.61, excitedProbPct: 68 },
      { qubit: 'Q3 (Thermal)', thetaRad: 2.21, phiRad: 0.42, blochX: 0.73, blochY: 0.33, blochZ: -0.59, excitedProbPct: 91 },
    ],
  },
  leafHeatmap: [
    [0.12, 0.18, 0.25, 0.21, 0.14, 0.10],
    [0.16, 0.42, 0.68, 0.54, 0.28, 0.15],
    [0.22, 0.74, 0.96, 0.88, 0.49, 0.20],
    [0.19, 0.65, 0.91, 0.82, 0.41, 0.17],
    [0.14, 0.33, 0.48, 0.39, 0.24, 0.12],
    [0.09, 0.15, 0.19, 0.16, 0.11, 0.08],
  ],
};

export const INITIAL_TIMELINE_FIXTURE: MissionTimelineEvent[] = [
  {
    id: 'ev-1',
    phase: 'PATROLLING_AND_SCANNING',
    title: 'Autonomous Row Patrol Started',
    detail: 'Rover QR-07 scanning Rows 1–4 with 3D LiDAR + Red-Edge hyperspectral camera.',
    timestamp: '18:33:40',
    status: 'ACTIVE',
  },
  {
    id: 'ev-2',
    phase: 'DISEASE_DETECTED',
    title: 'Early Blight Flagged at Row 3, Plant 5',
    detail: 'Quantum VQC detected presymptomatic Alternaria solani (96.8% confidence).',
    timestamp: '18:34:12',
    status: 'PENDING',
  },
  {
    id: 'ev-3',
    phase: 'RETURNING_TO_CAMP',
    title: 'Returning to Base Camp Dispensary',
    detail: 'Navigating obstacle-free lane toward Base Camp Bio-Mixer (-8.5, -6.2).',
    timestamp: '18:34:38',
    status: 'PENDING',
  },
  {
    id: 'ev-4',
    phase: 'SYNTHESIZING_MEDICINE',
    title: 'Synthesizing Targeted Organic Formula',
    detail: 'Blending 45 mL Bio-Copper + Bacillus Q-14 micro-emulsion.',
    timestamp: '18:35:05',
    status: 'PENDING',
  },
  {
    id: 'ev-5',
    phase: 'DEPLOYING_TO_FIELD',
    title: 'Deploying to Row 3, Plant 5',
    detail: 'Precision transit to locked coordinates (x: 4.6, z: 1.2).',
    timestamp: '18:35:32',
    status: 'PENDING',
  },
  {
    id: 'ev-6',
    phase: 'TREATING_PLANT',
    title: 'Micro-Mist Treatment Complete',
    detail: '45 mL targeted spray delivered; P-R3C5 status updated to TREATED.',
    timestamp: '18:35:58',
    status: 'PENDING',
  },
];

export const INITIAL_CONVERSATION_FIXTURE: ConversationMessage[] = [
  {
    id: 'msg-1',
    sender: 'system',
    timestamp: '18:33:42',
    transcript:
      'Rover QR-07 patrol online across 24 crop stations. Quantum VQC spectral scanner calibrated.',
    audioCueLabel: 'Telemetry Chime · Nominal',
  },
  {
    id: 'msg-2',
    sender: 'system',
    timestamp: '18:34:14',
    transcript:
      'Early blight detected at Row 3, Plant 5 (96.8% Quantum VQC confidence). Approve targeted organic synthesis (45 mL Bio-Copper + Bacillus Q-14)?',
    audioCueLabel: 'Diagnostic Alert · Spoken Prompt',
    requiresAction: true,
    actionTag: 'P-R3C5 Synthesis Approval',
  },
];
