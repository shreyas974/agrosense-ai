import models from './models.json';
import {
  buildKanmaniReport,
  SIMULATED_FORMULATIONS,
  type AgreementStatus,
  type KanmaniLang,
  type KanmaniReport,
  type KanmaniStage,
  type KanmaniVoice,
} from './kanmani';
import type { LivePredictionResponse } from './inferenceClient';

export { models };
export type Point = { x: number; z: number };
export type Phase =
  | 'idle'
  | 'outbound'
  | 'scanning'
  | 'returning'
  | 'analyzing'
  | 'awaiting_confirmation'
  | 'mixing'
  | 'delivering'
  | 'treating'
  | 'complete'
  | 'stopped';

export type Plant = Point & {
  id: string;
  features: number[];
  moistureIndex: number; // SIMULATED normalized 0..1 value, not calibrated VWC
  treated: boolean;
};

export type Event = { time: number; message: string };

export interface DiagnosisDetail {
  source: 'live-plantvillage' | 'synthetic-fixture';
  sampleId: string | null;
  predictedClass: string;
  classicalClass: string;
  classicalScore: number;
  classicalLatencyMs: number | null;
  quantumClass: string;
  quantumScore: number;
  quantumLatencyMs: number | null;
  agreement: AgreementStatus;
  uncertaintyReason: string | null;
  formulaCode: string | null;
}

export const CAMP: Point = { x: -9, z: 0 };

export const phases: Phase[] = [
  'outbound',
  'scanning',
  'returning',
  'analyzing',
  'awaiting_confirmation',
  'mixing',
  'delivering',
  'treating',
  'complete',
];

export const labels: Record<Phase, string> = {
  idle: 'Ready at camp',
  outbound: 'Driving to plant',
  scanning: 'Collecting leaf observation',
  returning: 'Returning sample to camp',
  analyzing: 'Comparing Classical vs Quantum',
  awaiting_confirmation: 'Awaiting operator confirmation',
  mixing: 'Preparing simulated formula',
  delivering: 'Redeploying to target plant',
  treating: 'Simulated treatment dispensing',
  complete: 'Mission complete',
  stopped: 'Emergency stop',
};

export function quantumFeatures(x: number[], theta: number[]) {
  let s = new Array(16).fill(0);
  s[0] = 1;
  const ry = (q: number, a: number) => {
    const c = Math.cos(a / 2),
      d = Math.sin(a / 2);
    for (let i = 0; i < 16; i++) {
      if (i & (1 << q)) continue;
      const j = i | (1 << q),
        u = s[i],
        v = s[j];
      s[i] = c * u - d * v;
      s[j] = d * u + c * v;
    }
  };
  x.forEach((v, q) => ry(q, v * Math.PI));
  for (let l = 0; l < 2; l++) {
    for (let q = 0; q < 4; q++) ry(q, theta[l * 4 + q]);
    for (let q = 0; q < 3; q++) s = s.map((_, i) => s[i & (1 << q) ? i ^ (1 << (q + 1)) : i]);
  }
  return Array.from({ length: 4 }, (_, q) => s.reduce((sum, v, i) => sum + v * v * (i & (1 << q) ? -1 : 1), 0));
}

export function predict(features: number[], kind: 'classical' | 'quantum') {
  const p = models[kind].parameters;
  const f = kind === 'quantum' ? quantumFeatures(features, p.slice(0, 8)) : features;
  const w = p.slice(-5);
  return 1 / (1 + Math.exp(-(f.reduce((a, v, i) => a + v * w[i], 0) + w[4])));
}

export class Simulation {
  plants: Plant[] = Array.from({ length: 24 }, (_, i) => ({
    id: `T-${String(i + 1).padStart(2, '0')}`,
    x: -3 + (i % 6) * 2,
    z: -5 + Math.floor(i / 6) * 3.2,
    features:
      i % 4 === 0
        ? [0.72, 0.66, 0.55, 0.32]
        : i % 4 === 1
          ? [0.08, 0.12, 0.1, 0.88]
          : i % 4 === 2
            ? [0.48, 0.4, 0.31, 0.55]
            : [0.8, 0.55, 0.65, 0.22],
    moistureIndex: i % 4 === 0 ? 0.34 : i % 4 === 1 ? 0.62 : i % 4 === 2 ? 0.48 : 0.29,
    treated: false,
  }));

  phase: Phase = 'idle';
  paused = false;
  time = 0;
  phaseTime = 0;
  position: Point = { ...CAMP };
  heading = 0;
  target = 'T-01';
  events: Event[] = [];
  path: Point[] = [];
  observation: number[] | null = null;
  observedMoisture: number | null = null;
  result: { classical: number; quantum: number } | null = null;
  diagnosis: DiagnosisDetail | null = null;
  pendingLivePrediction: LivePredictionResponse | null = null;
  selectedSampleId: string | null = null;
  selectedModel: 'classical' | 'quantum' = 'classical';
  requireConfirmation = false;
  confirmationGranted = false;
  kanmaniLang: KanmaniLang = 'en';
  kanmaniVoice: KanmaniVoice = 'FEMALE';
  dose = 0;
  batch = 0;
  distance = 0;
  speed = 1;
  reducedMotion = false;

  get plant() {
    return this.plants.find((p) => p.id === this.target)!;
  }

  get active() {
    return this.phase !== 'idle' && this.phase !== 'complete' && this.phase !== 'stopped';
  }

  log(message: string) {
    this.events.push({ time: this.time, message });
  }

  select(id: string) {
    if (this.active || !this.plants.some((p) => p.id === id)) return false;
    this.target = id;
    return true;
  }

  queueLivePrediction(prediction: LivePredictionResponse | null) {
    this.pendingLivePrediction = prediction;
    this.selectedSampleId = prediction?.sampleId ?? null;
  }

  start() {
    if (this.active) return false;
    this.position = { ...CAMP };
    this.phaseTime = 0;
    this.observation = null;
    this.observedMoisture = null;
    this.result = null;
    this.diagnosis = null;
    this.confirmationGranted = !this.requireConfirmation;
    this.dose = 0;
    this.batch = 0;
    this.events = [];
    this.time = 0;
    this.distance = 0;
    this.paused = false;
    this.log(
      this.requireConfirmation
        ? 'Mission accepted. Stage 4 simulated treatment requires explicit confirmation at camp.'
        : 'Mission accepted. Simulated treatment authorized for this mission.'
    );
    this.go('outbound', this.plant);
    return true;
  }

  confirmTreatment(): boolean {
    if (this.phase !== 'awaiting_confirmation') return false;
    this.confirmationGranted = true;
    this.log('Operator confirmed Stage 4 simulated inert treatment preparation.');
    this.transition('mixing');
    return true;
  }

  withholdTreatment(): boolean {
    if (this.phase !== 'awaiting_confirmation') return false;
    this.confirmationGranted = false;
    this.log('Operator withheld simulated treatment at Base Camp.');
    this.transition('complete');
    return true;
  }

  reset() {
    const keepConfirm = this.requireConfirmation;
    const keepLang = this.kanmaniLang;
    const keepVoice = this.kanmaniVoice;
    const fresh = new Simulation();
    Object.assign(this, fresh);
    this.requireConfirmation = keepConfirm;
    this.kanmaniLang = keepLang;
    this.kanmaniVoice = keepVoice;
  }

  stop() {
    if (!this.active) return;
    this.phase = 'stopped';
    this.path = [];
    this.paused = false;
    this.log('Emergency stop: drive and dispenser disabled.');
  }

  transition(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
    this.log(labels[p]);
  }

  go(p: Phase, to: Point) {
    this.transition(p);
    /* Central access lane and row aisles keep the rover out of crop beds. */
    const start = { ...this.position };
    this.path = [
      { x: -6, z: start.z },
      { x: -6, z: to.z - 1 },
      { x: to.x, z: to.z - 1 },
    ];
    if (to === CAMP) {
      this.path = [
        { x: -6, z: start.z },
        { x: -6, z: 0 },
        { ...CAMP },
      ];
    }
  }

  kanmaniStage(): KanmaniStage {
    switch (this.phase) {
      case 'outbound':
      case 'scanning':
        return 'STAGE_1_FIELD_SCAN';
      case 'analyzing':
        return 'STAGE_2_DISEASE_DETECTION';
      case 'returning':
      case 'awaiting_confirmation':
        return 'STAGE_3_RETURN_TO_CAMP';
      case 'mixing':
        return 'STAGE_4_MEDICINE_PREPARATION';
      case 'delivering':
      case 'treating':
        return 'STAGE_5_DEPLOY_TO_TARGET';
      case 'stopped':
        return 'EMERGENCY_STOP';
      default:
        return 'MISSION_COMPLETE';
    }
  }

  getKanmaniReport(): KanmaniReport {
    return buildKanmaniReport({
      stage: this.kanmaniStage(),
      lang: this.kanmaniLang,
      voice: this.kanmaniVoice,
      plantId: this.target,
      cropSpecies: 'Tomato',
      sampleId: this.diagnosis?.sampleId ?? this.selectedSampleId ?? (this.observation ? `SYN-${this.target}` : null),
      coordinates: { x: this.position.x, z: this.position.z },
      moistureIndex: this.observedMoisture,
      predictedClass: this.diagnosis?.predictedClass ?? null,
      classicalClass: this.diagnosis?.classicalClass ?? null,
      classicalConfidence: this.diagnosis?.classicalScore ?? this.result?.classical ?? null,
      classicalLatencyMs: this.diagnosis?.classicalLatencyMs ?? null,
      quantumClass: this.diagnosis?.quantumClass ?? null,
      quantumConfidence: this.diagnosis?.quantumScore ?? this.result?.quantum ?? null,
      quantumLatencyMs: this.diagnosis?.quantumLatencyMs ?? null,
      agreement: this.diagnosis?.agreement ?? null,
      confirmationGranted: this.confirmationGranted,
      mixProgressPct: this.batch,
      dispenseProgressPct: this.dose,
    });
  }

  private resolveDiagnosis(): { shouldTreat: boolean } {
    if (this.pendingLivePrediction) {
      const live = this.pendingLivePrediction;
      this.result = {
        classical: live.classical.confidence,
        quantum: live.quantum.confidence,
      };
      const isDiseased =
        live.predictedClass !== 'tomato_healthy' && live.predictedClass !== 'uncertain';
      const formulaCode = isDiseased
        ? SIMULATED_FORMULATIONS[live.predictedClass]?.code ?? 'SIM-A'
        : null;
      this.diagnosis = {
        source: 'live-plantvillage',
        sampleId: live.sampleId ?? live.observationId,
        predictedClass: live.predictedClass,
        classicalClass: live.classical.predictedClass,
        classicalScore: live.classical.confidence,
        classicalLatencyMs: live.classical.latencyMs,
        quantumClass: live.quantum.predictedClass,
        quantumScore: live.quantum.confidence,
        quantumLatencyMs: live.quantum.latencyMs,
        agreement: live.agreement,
        uncertaintyReason: live.uncertaintyReason,
        formulaCode,
      };
      this.log(
        `Live PlantVillage inference: Classical=${live.classical.predictedClass} (${(live.classical.confidence * 100).toFixed(1)}%, ${live.classical.latencyMs.toFixed(1)} ms) vs Quantum=${live.quantum.predictedClass} (${(live.quantum.confidence * 100).toFixed(1)}%, ${live.quantum.latencyMs.toFixed(1)} ms) [${live.agreement}].`
      );
      return { shouldTreat: isDiseased };
    }

    const cScore = predict(this.observation!, 'classical');
    const qScore = predict(this.observation!, 'quantum');
    this.result = { classical: cScore, quantum: qScore };
    const score = this.result[this.selectedModel];
    const cCls = cScore >= 0.65 ? 'synthetic_disease_like' : cScore <= 0.35 ? 'synthetic_healthy_like' : 'uncertain';
    const qCls = qScore >= 0.65 ? 'synthetic_disease_like' : qScore <= 0.35 ? 'synthetic_healthy_like' : 'uncertain';
    const agreement: AgreementStatus =
      cCls === 'uncertain' || qCls === 'uncertain'
        ? 'uncertain'
        : cCls === qCls
          ? 'agree'
          : 'discrepancy';
    const predictedClass =
      score >= 0.65 ? 'synthetic_disease_like' : score <= 0.35 ? 'synthetic_healthy_like' : 'uncertain';

    this.diagnosis = {
      source: 'synthetic-fixture',
      sampleId: `SYN-${this.target}`,
      predictedClass,
      classicalClass: cCls,
      classicalScore: cScore,
      classicalLatencyMs: 0.2,
      quantumClass: qCls,
      quantumScore: qScore,
      quantumLatencyMs: 0.4,
      agreement,
      uncertaintyReason:
        predictedClass === 'uncertain'
          ? 'Synthetic score in uncertain band (0.35..0.65); withheld for review.'
          : agreement === 'discrepancy'
            ? 'Classical and Quantum synthetic scores disagreed across threshold.'
            : null,
      formulaCode: score >= 0.65 ? 'SIM-A' : null,
    };
    this.log(`${this.selectedModel} score: ${score.toFixed(3)} (uncalibrated, synthetic fixture).`);
    return { shouldTreat: score >= 0.65 };
  }

  tick(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.25) {
      throw new Error('Use a fixed timestep between 0 and .25 s');
    }
    if (!this.active || this.paused) return;
    if (this.phase === 'awaiting_confirmation') return;

    this.time += dt;
    this.phaseTime += dt;

    if (this.path.length) {
      const next = this.path[0],
        dx = next.x - this.position.x,
        dz = next.z - this.position.z,
        d = Math.hypot(dx, dz),
        step = Math.min(d, dt * 2.3);
      this.heading = Math.atan2(dx, dz);
      if (d > 0) {
        this.position.x += (dx / d) * step;
        this.position.z += (dz / d) * step;
        this.distance += step;
      }
      if (d <= step + 0.00001) this.path.shift();
      if (!this.path.length) {
        this.transition(
          this.phase === 'outbound' ? 'scanning' : this.phase === 'returning' ? 'analyzing' : 'treating'
        );
      }
      return;
    }

    if (this.phase === 'scanning' && this.phaseTime >= 3) {
      this.observation = [...this.plant.features];
      this.observedMoisture = this.plant.moistureIndex;
      this.log(
        `Observation captured (simulated moisture ${this.observedMoisture.toFixed(2)}); no ground-truth label supplied.`
      );
      this.go('returning', CAMP);
    } else if (this.phase === 'analyzing' && this.phaseTime >= 3) {
      const { shouldTreat } = this.resolveDiagnosis();
      if (shouldTreat) {
        if (this.requireConfirmation && !this.confirmationGranted) {
          this.transition('awaiting_confirmation');
        } else {
          this.transition('mixing');
        }
      } else {
        const cls = this.diagnosis?.predictedClass;
        this.log(
          cls === 'tomato_healthy' || cls === 'synthetic_healthy_like'
            ? 'Healthy prediction: treatment withheld.'
            : 'Uncertain prediction: treatment withheld for review.'
        );
        this.transition('complete');
      }
    } else if (this.phase === 'mixing') {
      this.batch = Math.min(100, (this.phaseTime / 4) * 100);
      if (this.phaseTime >= 4) {
        const code = this.diagnosis?.formulaCode ?? 'SIM-A';
        this.log(`${code} ready: SIMULATED inert virtual carrier + marker units (no real chemical).`);
        this.go('delivering', this.plant);
      }
    } else if (this.phase === 'treating') {
      this.dose = Math.min(100, (this.phaseTime / 4) * 100);
      if (this.phaseTime >= 4) {
        this.plant.treated = true;
        this.log(`Applied 100 virtual units to ${this.target}. No biological recovery claim.`);
        this.transition('complete');
      }
    }
  }
}
