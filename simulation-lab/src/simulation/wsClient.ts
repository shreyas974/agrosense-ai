/**
 * Unified WebSocket & REST client connecting the Next.js Kanmani Command Center
 * to the FastAPI backend bridge (`ws://127.0.0.1:8000/ws/kanmani`).
 */

import { DEFAULT_INFERENCE_URL, type LivePredictionResponse } from './inferenceClient';
import type { KanmaniLang, KanmaniVoice } from './kanmani';

export interface TimelineEntry {
  stage: 'FIELD_SCAN' | 'DISEASE_DETECTION' | 'RETURN_TO_CAMP' | 'MEDICINE_PREP' | 'DEPLOY_TREATMENT';
  status: 'pending' | 'active' | 'done';
}

export interface BenchmarkReport {
  dataset: {
    name: string;
    totals: { train: number; val: number; test: number };
    classes: string[];
    nearDuplicatesRemoved: number;
  };
  models: {
    classicalFullCnn: {
      modelVersion: string;
      architecture: string;
      test: { accuracy: number; macroF1: number; testSamples: number };
      inferenceLatency: { meanMs: number; p95Ms: number };
    };
    classicalPca4Logistic: {
      test: { accuracy: number; macroF1: number };
    };
    classicalPca4Mlp: {
      test: { accuracy: number; macroF1: number };
    };
    quantumVqc4Qubit: {
      modelVersion: string;
      seed: number;
      test: { accuracy: number; macroF1: number; testSamples: number };
      circuitLatency: { meanMs: number; p95Ms: number };
    };
  };
  quantumCircuitSpecs: {
    nQubits: number;
    nLayers: number;
    circuitDepth: number;
    numGates: number;
    pennylaneVersion: string;
  };
  honestConclusion: string;
}

export interface InspectionRecord {
  plantId: string;
  sampleId: string;
  cameraCapture: string;
  cameraValidity: string;
  pairing: string;
  cameraPrediction: LivePredictionResponse;
  pairedDatasetPrediction: LivePredictionResponse;
}

export interface BridgeStateSnapshot {
  schemaVersion: string;
  stage: string;
  kanmaniStage: string;
  lang: KanmaniLang;
  voice: KanmaniVoice;
  telemetrySource: 'gazebo-live' | 'browser-sim' | 'standby';
  gazeboConnected: boolean;
  rover: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    distance: number;
    phase: string;
    target: string;
    cropSpecies: string;
    moistureIndexSimulated: number | null;
    scanCount: number;
    replans: number;
    frontClearance: number;
    arms: string;
    joints: Record<string, number>;
    lidar: [number, number][];
    plannedPath: [number, number][];
    cameraReady: boolean;
    cameraFrames: number;
  };
  inspectionResults: InspectionRecord[];
  sample: {
    sampleId: string;
    cropSpecies: string;
    imageUrl: string;
    width?: number;
    height?: number;
  } | null;
  prediction: LivePredictionResponse | null;
  confirmationGranted: boolean;
  batchPct: number;
  dosePct: number;
  timeline: TimelineEntry[];
  benchmark: BenchmarkReport | null;
  kanmani: {
    stage: string;
    lang: KanmaniLang;
    voice: KanmaniVoice;
    persona: string;
    displayText: string;
    spokenText: string;
    spokenLangCode: 'en-IN' | 'kn-IN';
    actionBlock: {
      state: string;
      voice: KanmaniVoice;
      lang: 'en' | 'kn';
      disease: string;
      action: string;
    };
  };
  events: { time: string; message: string }[];
  updatedAtUtc: string;
}

export function wsUrlFor(httpBase = DEFAULT_INFERENCE_URL): string {
  const clean = httpBase.replace(/\/$/, '');
  return clean.replace(/^http/i, 'ws') + '/ws/kanmani';
}

export async function fetchBenchmarkMetrics(baseUrl = DEFAULT_INFERENCE_URL): Promise<BenchmarkReport | null> {
  try {
    const res = await fetch(`${baseUrl}/v1/metrics`);
    if (!res.ok) return null;
    return (await res.json()) as BenchmarkReport;
  } catch {
    return null;
  }
}

export async function triggerGazeboMission(
  mode: 'inspect' | 'start' | 'stop',
  baseUrl = DEFAULT_INFERENCE_URL
): Promise<{ ok: boolean; detail: string }> {
  const url = mode === 'stop' ? `${baseUrl}/api/mission/stop` : `${baseUrl}/api/mission/start?mode=${mode}`;
  const res = await fetch(url, { method: 'POST' });
  const text = await res.text();
  return { ok: res.ok, detail: text };
}

export async function fetchKanmaniAudioBlob(
  text: string,
  lang: KanmaniLang,
  voice: KanmaniVoice,
  baseUrl = DEFAULT_INFERENCE_URL
): Promise<{ url: string; voiceId: string } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(`${baseUrl}/api/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: '1.0', text, lang, voice }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const blob = await res.blob();
    const voiceId = res.headers.get('X-Kanmani-Voice') || `${lang}-${voice}`;
    return { url: URL.createObjectURL(blob), voiceId };
  } catch {
    return null;
  }
}

export class KanmaniWsClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private readonly url: string;
  private readonly onState: (snap: BridgeStateSnapshot) => void;
  private readonly onStatus: (connected: boolean) => void;

  constructor(
    onState: (snap: BridgeStateSnapshot) => void,
    onStatus: (connected: boolean) => void,
    baseUrl = DEFAULT_INFERENCE_URL
  ) {
    this.url = wsUrlFor(baseUrl);
    this.onState = onState;
    this.onStatus = onStatus;
  }

  connect(): void {
    if (this.closed || typeof WebSocket === 'undefined') return;
    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.onStatus(true);
    };

    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type?: string; data?: BridgeStateSnapshot };
        if (msg.type === 'state' && msg.data) {
          this.onState(msg.data);
        }
      } catch {
        // Ignore malformed frames
      }
    };

    this.ws.onclose = () => {
      this.onStatus(false);
      this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.onStatus(false);
    };
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 2500);
  }

  send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  close(): void {
    this.closed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
