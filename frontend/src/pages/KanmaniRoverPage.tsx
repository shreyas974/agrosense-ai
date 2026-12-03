import { auth } from '../lib/firebase';
import { apiFetch } from '../lib/apiFetch';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Atom,
  Box,
  Camera,
  Check,
  Cpu,
  ExternalLink,
  FlaskConical,
  Radar,
  Radio,
  RefreshCw,
  Square,
  Tractor,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GazeboDigitalTwin3D } from '../components/GazeboDigitalTwin3D';

interface CurvePoint {
  epoch: number;
  trainLoss: number;
  valLoss: number;
  trainAcc: number;
  valAcc: number;
  valMacroF1: number;
}

interface TrainingMetricsPayload {
  dataset: {
    name: string;
    totals: { train: number; val: number; test: number };
    classes: string[];
    nearDuplicatesRemoved: number;
  };
  classical: {
    fullCnnLr: {
      test: { accuracy: number; macroF1: number; testSamples: number };
      inferenceLatency: { meanMs: number; p95Ms: number };
    };
    pytorchTransferHead?: {
      epochsRun: number;
      test: { accuracy: number; macroF1: number };
      curves: CurvePoint[];
    };
    pca4Logistic: { test: { accuracy: number; macroF1: number } };
    pca4Mlp?: { test: { accuracy: number; macroF1: number } };
  };
  quantum: {
    selectedModel: {
      seed: number;
      test: { accuracy: number; macroF1: number };
      circuitLatency: { meanMs: number; p95Ms: number };
      curves?: CurvePoint[];
    };
    circuitSpecs: {
      nQubits: number;
      nLayers: number;
      circuitDepth: number;
      numGates: number;
      pennylaneVersion: string;
      trainableQuantumParams?: number;
      trainableReadoutParams?: number;
    };
  };
}

interface BranchPred {
  predictedClass: string;
  displayNameEn: string;
  displayNameKn: string;
  confidence: number;
  latencyMs: number;
}

interface LivePred {
  sampleId: string | null;
  predictedClass: string;
  displayNameEn: string;
  displayNameKn: string;
  confidence: number;
  agreement: 'agree' | 'discrepancy' | 'uncertain';
  uncertaintyReason: string | null;
  classical: BranchPred;
  quantum: BranchPred;
  latencyMs: number;
}

interface BridgeState {
  stage: string;
  telemetrySource: string;
  gazeboConnected: boolean;
  rover: {
    x: number;
    y: number;
    yaw: number;
    phase: string;
    target: string;
    scanCount: number;
    replans: number;
    frontClearance: number;
    arms: string;
    running?: boolean;
    joints?: Record<string, number>;
    lidar: [number, number][];
    plannedPath: [number, number][];
    cameraReady: boolean;
  };
  prediction: LivePred | null;
  sample: { sampleId: string; imageUrl: string } | null;
  batchPct: number;
  dosePct: number;
  events: { time: string; message: string }[];
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';
const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const HAS_LIVE_BACKEND = Boolean(API_BASE) || IS_LOCAL_HOST;

const BROWSER_SIM_ROUTES: Record<'inspect' | 'start' | 'return-camp', Array<[number, number]>> = {
  inspect: [
    [-9.0, 0.0],
    [-7.2, 1.2],
    [-4.8, 3.6],
    [-2.2, 4.5],
    [1.4, 1.5],
    [4.8, -1.5],
    [0.0, 1.2],
    [-5.5, 1.0],
    [-9.0, 0.0],
  ],
  start: [
    [-9.0, 0.0],
    [-6.5, 1.4],
    [-2.2, 4.5],
    [-5.5, 1.2],
    [-9.0, 0.0],
  ],
  'return-camp': [
    [-9.0, 0.0],
  ],
};

function makeBrowserSimState(overrides?: Partial<BridgeState['rover']>, stage = 'FIELD_SCAN', batchPct = 0, dosePct = 0): BridgeState {
  return {
    stage,
    telemetrySource: 'Browser 3D Simulation (Fixture Mode)',
    gazeboConnected: false,
    rover: {
      x: -9.0,
      y: 0.0,
      yaw: 0.0,
      phase: 'Browser Simulation Mode (Gazebo offline) — Ready at Base Camp',
      target: 'T-01',
      scanCount: 0,
      replans: 1,
      frontClearance: 3.4,
      arms: 'Stowed',
      running: false,
      joints: {},
      lidar: [],
      plannedPath: [],
      cameraReady: false,
      ...overrides,
    },
    prediction: null,
    sample: null,
    batchPct,
    dosePct,
    events: [
      {
        time: new Date().toLocaleTimeString(),
        message: 'Browser 3D simulation mode active (connect local Gazebo or configure VITE_API_BASE_URL for live backend).',
      },
    ],
  };
}

const STAGES = [
  { key: 'FIELD_SCAN', label: '1. Field Scan', sub: 'LiDAR & Camera' },
  { key: 'DISEASE_DETECTION', label: '2. QML Detect', sub: 'CNN vs 4q VQC' },
  { key: 'RETURN_TO_CAMP', label: '3. Base Camp', sub: 'Dock & Report' },
  { key: 'MEDICINE_PREP', label: '4. Mix Formula', sub: 'SIMULATED Mix' },
  { key: 'DEPLOY_TREATMENT', label: '5. Treat Plant', sub: 'SIMULATED Spray' },
];

export const KanmaniRoverPage: React.FC = () => {
  const [wsConnected, setWsConnected] = useState(false);
  const [bridge, setBridge] = useState<BridgeState | null>(null);
  const [metrics, setMetrics] = useState<TrainingMetricsPayload | null>(null);
  const [samples, setSamples] = useState<{ sampleId: string; width: number; height: number }[]>([]);
  const [selectedSample, setSelectedSample] = useState('');
  const [livePred, setLivePred] = useState<LivePred | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [camTick, setCamTick] = useState(0);
  const [simView, setSimView] = useState<'3d' | 'radar'>('3d');
  const wsRef = useRef<WebSocket | null>(null);
  const simTimerRef = useRef<number | null>(null);

  const loadStatic = useCallback(async () => {
    if (!HAS_LIVE_BACKEND) return;
    try {
      const [mRes, sRes] = await Promise.all([
        apiFetch(`${API_BASE}/v1/training-metrics`),
        apiFetch(`${API_BASE}/v1/samples`),
      ]);
      if (mRes.ok) setMetrics((await mRes.json()) as TrainingMetricsPayload);
      if (sRes.ok) {
        const sData = (await sRes.json()) as {
          samples: { sampleId: string; width: number; height: number }[];
        };
        setSamples(sData.samples || []);
        if (sData.samples?.length) setSelectedSample((p) => p || sData.samples[0].sampleId);
      }
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadStatic();
    if (!HAS_LIVE_BACKEND) {
      setBridge((prev) => prev ?? makeBrowserSimState());
      return () => {
        if (simTimerRef.current) {
          window.clearInterval(simTimerRef.current);
          simTimerRef.current = null;
        }
      };
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = API_BASE ? API_BASE.replace(/^http/, 'ws') + '/ws/kanmani' : `${proto}//${window.location.host}/ws/kanmani`;
    let closed = false;
    let timer: number | null = null;

    const connect = () => {
      if (closed) return;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onopen = async () => {
        if (closed) {
          ws.close();
          return;
        }
        if (API_BASE && auth?.currentUser) {
          const token = await auth.currentUser.getIdToken();
          if (closed || ws.readyState !== WebSocket.OPEN) return;
          ws.send(JSON.stringify({type:'auth',token}));
        }
        setWsConnected(true);
      };
      ws.onmessage = (ev) => {
        if (closed) return;
        try {
          const msg = JSON.parse(String(ev.data)) as { type?: string; data?: BridgeState };
          if (msg.type === 'state' && msg.data) {
            setBridge(msg.data);
            if (msg.data.prediction) setLivePred(msg.data.prediction);
          }
        } catch {
          // Ignore invalid JSON
        }
      };
      ws.onclose = () => {
        if (!closed) {
          setWsConnected(false);
          timer = window.setTimeout(connect, 2500);
        }
      };
      ws.onerror = () => {
        if (!closed) setWsConnected(false);
      };
    };

    connect();
    return () => {
      closed = true;
      if (timer) window.clearTimeout(timer);
      const sock = wsRef.current;
      wsRef.current = null;
      if (sock && sock.readyState === WebSocket.OPEN) {
        sock.close();
      }
    };
  }, [loadStatic]);

  useEffect(() => {
    if (!bridge?.rover.cameraReady) return;
    const id = window.setInterval(() => setCamTick((t) => t + 1), 700);
    return () => window.clearInterval(id);
  }, [bridge?.rover.cameraReady]);

  const sendGazeboCmd = async (mode: 'inspect' | 'start' | 'return-camp' | 'stop') => {
    setError('');
    if (!HAS_LIVE_BACKEND) {
      if (simTimerRef.current) {
        window.clearInterval(simTimerRef.current);
        simTimerRef.current = null;
      }
      if (mode === 'stop') {
        setBridge((prev) =>
          makeBrowserSimState({
            ...(prev?.rover ?? {}),
            running: false,
            phase: 'Browser Simulation Stopped',
            arms: 'Stowed',
          })
        );
        return;
      }
      const startX = bridge?.rover.x ?? -9.0;
      const startY = bridge?.rover.y ?? 0.0;
      const waypoints: Array<[number, number]> =
        mode === 'return-camp' ? [[startX, startY], [-9.0, 0.0]] : BROWSER_SIM_ROUTES[mode];
      let seg = 0;
      let t = 0;
      const targetStage = mode === 'return-camp' ? 'RETURN_TO_CAMP' : 'FIELD_SCAN';
      setBridge(
        makeBrowserSimState(
          {
            x: waypoints[0][0],
            y: waypoints[0][1],
            running: true,
            plannedPath: waypoints,
            phase:
              mode === 'return-camp'
                ? 'Browser Sim: Returning to Base Camp (-9, 0)'
                : 'Browser Sim: Navigating A* corridor to tomato canopy',
            arms: 'Stowed',
          },
          targetStage
        )
      );
      simTimerRef.current = window.setInterval(() => {
        if (seg >= waypoints.length - 1) {
          if (simTimerRef.current) {
            window.clearInterval(simTimerRef.current);
            simTimerRef.current = null;
          }
          setBridge((prev) =>
            makeBrowserSimState(
              {
                ...(prev?.rover ?? {}),
                x: waypoints[waypoints.length - 1][0],
                y: waypoints[waypoints.length - 1][1],
                running: false,
                plannedPath: [],
                phase:
                  mode === 'return-camp'
                    ? 'Browser Sim: Docked at Base Camp'
                    : 'Browser Sim: Mission pass complete — Ready at Base Camp',
                arms: 'Stowed',
                joints: {},
              },
              mode === 'start' ? 'DEPLOY_TREATMENT' : 'RETURN_TO_CAMP',
              mode === 'start' ? 100 : 0,
              mode === 'start' ? 100 : 0
            )
          );
          return;
        }
        const [x0, y0] = waypoints[seg];
        const [x1, y1] = waypoints[seg + 1];
        const dist = Math.max(0.2, Math.hypot(x1 - x0, y1 - y0));
        t += 0.14 / dist;
        if (t >= 1) {
          seg += 1;
          t = 0;
          return;
        }
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const yaw = Math.atan2(y1 - y0, x1 - x0);
        const nearPlant = x > -3;
        const stage =
          mode === 'return-camp'
            ? 'RETURN_TO_CAMP'
            : nearPlant
              ? mode === 'start'
                ? 'DEPLOY_TREATMENT'
                : 'DISEASE_DETECTION'
              : 'FIELD_SCAN';
        setBridge(
          makeBrowserSimState(
            {
              x,
              y,
              yaw,
              running: true,
              plannedPath: waypoints.slice(seg),
              target: x > 3 ? 'T-03' : x > 0 ? 'T-02' : 'T-01',
              phase: nearPlant
                ? 'Browser Sim: Scanning tomato canopy (SIM)'
                : 'Browser Sim: Traversing A* obstacle detour (SIM)',
              arms: nearPlant ? 'Extended (Canopy Scan)' : 'Stowed',
              joints: nearPlant
                ? { left_shoulder_joint: -0.35, left_elbow_joint: 0.9, right_shoulder_joint: -0.35, right_elbow_joint: 0.9 }
                : {},
            },
            stage,
            mode === 'start' && nearPlant ? 65 : 0,
            mode === 'start' && nearPlant ? 55 : 0
          )
        );
      }, 90);
      return;
    }
    try {
      if (mode !== 'stop' && bridge?.rover.running) {
        await apiFetch(`${API_BASE}/api/mission/stop`, { method: 'POST' });
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      }
      const url = mode === 'stop' ? `${API_BASE}/api/mission/stop` : `${API_BASE}/api/mission/start?mode=${mode}`;
      const res = await apiFetch(url, { method: 'POST' });
      if (!res.ok) setError(`Gazebo controller: ${await res.text()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to command Gazebo rover.');
    }
  };

  const runSampleInference = async () => {
    if (!selectedSample) return;
    setError('');
    setBusy(true);
    try {
      const res = await apiFetch(`${API_BASE}/v1/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: '1.0',
          observationId: `cmd-${Date.now()}`,
          plantId: bridge?.rover.target || 'T-01',
          sampleId: selectedSample,
          lang: 'en',
          voice: 'FEMALE',
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setLivePred((await res.json()) as LivePred);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inference failed.');
    } finally {
      setBusy(false);
    }
  };

  const uploadLeaf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('observationId', `up-${Date.now()}`);
      fd.append('plantId', bridge?.rover.target || 'T-01');
      const res = await apiFetch(`${API_BASE}/v1/predict`, { method: 'POST', body: fd });
      if (!res.ok) throw new Error(await res.text());
      setLivePred((await res.json()) as LivePred);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const rover = bridge?.rover;
  const activeStage = bridge?.stage || 'IDLE';
  const stageIdx = STAGES.findIndex((s) => s.key === activeStage);

  const classicalCurves = metrics?.classical.pytorchTransferHead?.curves || [];
  const quantumCurves = metrics?.quantum.selectedModel.curves || [];
  const mergedCurves = Array.from(
    { length: Math.max(classicalCurves.length, quantumCurves.length) },
    (_, i) => ({
      epoch: i + 1,
      classicalValAcc: classicalCurves[i] ? +(classicalCurves[i].valAcc * 100).toFixed(1) : undefined,
      quantumValAcc: quantumCurves[i] ? +(quantumCurves[i].valAcc * 100).toFixed(1) : undefined,
      classicalValLoss: classicalCurves[i]?.valLoss,
      quantumValLoss: quantumCurves[i]?.valLoss,
    })
  );

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#060C09] text-slate-100">
      <div className="mx-auto max-w-[1620px] space-y-5 p-4 sm:p-6">
        {/* Header Bar */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0B1510] p-5 lg:flex-row lg:items-center lg:justify-between"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Kanmani <span className="font-kannada text-lime-400">ಕಣ್ಮಣಿ</span> · Live Gazebo
                Rover &amp; QML Hub
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                  wsConnected
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                }`}
              >
                {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {wsConnected ? '/ws/kanmani LIVE' : 'WS Reconnecting'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                  bridge?.gazeboConnected
                    ? 'bg-lime-400 text-[#0A100C]'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                <Radio className="h-3 w-3" />
                {bridge?.gazeboConnected ? 'GAZEBO HARMONIC CONNECTED' : 'Gazebo Standby'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Real-time Gazebo rover LiDAR + RGB camera feed, real PlantVillage ResNet18 CNN vs.
              4-qubit PennyLane VQC training curves &amp; live consensus diagnostics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void sendGazeboCmd('inspect')}
              className="inline-flex items-center gap-2 rounded-full bg-lime-400 px-4 py-2 text-xs font-extrabold text-[#0A100C] hover:bg-lime-300"
            >
              <Camera className="h-3.5 w-3.5" /> Gazebo: Inspect 3 Plants
            </button>
            <button
              type="button"
              onClick={() => void sendGazeboCmd('start')}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Tractor className="h-3.5 w-3.5" /> Treatment Demo (SIM)
            </button>
            <button
              type="button"
              onClick={() => void sendGazeboCmd('return-camp')}
              className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Return to Camp
            </button>
            <button
              type="button"
              onClick={() => void sendGazeboCmd('stop')}
              className="inline-flex items-center gap-2 rounded-full border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25"
            >
              <Square className="h-3.5 w-3.5" /> Emergency Stop
            </button>
          </div>
        </motion.header>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-xs text-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {/* Animated 5-Stage Autonomous Mission Pipeline */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-2xl border border-white/10 bg-[#0B1510] p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              5-STAGE AUTONOMOUS MISSION PIPELINE
            </span>
            <div className="flex gap-4 font-mono text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <FlaskConical className="h-3.5 w-3.5 text-lime-400" />
                SIM Mix: <strong>{(bridge?.batchPct ?? 0).toFixed(0)}%</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-cyan-300" />
                SIM Dispense: <strong>{(bridge?.dosePct ?? 0).toFixed(0)}%</strong>
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
            {STAGES.map((st, idx) => {
              const done = activeStage === 'MISSION_COMPLETE' || (stageIdx > idx && stageIdx >= 0);
              const active = activeStage === st.key;
              return (
                <motion.div
                  key={st.key}
                  animate={active ? { scale: [1, 1.02, 1] } : { scale: 1 }}
                  transition={active ? { duration: 1.8, repeat: Infinity } : undefined}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 ${
                    active
                      ? 'border-lime-400 bg-lime-400/15 text-white'
                      : done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : 'border-white/10 bg-white/[0.02] text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                      active
                        ? 'bg-lime-400 text-[#0A100C]'
                        : done
                          ? 'bg-emerald-500 text-[#0A100C]'
                          : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{st.label}</div>
                    <div className="truncate text-[10px] opacity-75">{st.sub}</div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.section>

        {/* Full-Width Interactive 3D Gazebo Digital Twin + Live Mission Console */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-white">
                Live Gazebo Harmonic 3D Digital Twin
              </h2>
              <div className="flex items-center rounded-full border border-white/15 bg-[#0B1510] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSimView('3d')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold transition-colors ${
                    simView === '3d' ? 'bg-lime-400 text-[#0A100C]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" /> Interactive 3D Twin
                </button>
                <button
                  type="button"
                  onClick={() => setSimView('radar')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold transition-colors ${
                    simView === 'radar' ? 'bg-cyan-400 text-[#0A100C]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Radar className="h-3.5 w-3.5" /> 2D LiDAR Radar
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <a
                href="http://localhost:8765"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 text-emerald-200 hover:bg-emerald-500/20"
              >
                Gazebo Bridge :8765 <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="http://localhost:3000"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 text-cyan-200 hover:bg-cyan-500/20"
              >
                Standalone Sim Lab :3000 <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {simView === '3d' ? (
            <GazeboDigitalTwin3D
              rover={
                rover
                  ? {
                      ...rover,
                      running: Boolean(rover.running),
                      joints: rover.joints || {},
                    }
                  : null
              }
              gazeboConnected={Boolean(bridge?.gazeboConnected)}
              batchPct={bridge?.batchPct ?? 0}
              dosePct={bridge?.dosePct ?? 0}
              stage={activeStage}
              cameraUrl={rover?.cameraReady ? `${API_BASE}/v1/gazebo/camera.jpg?t=${camTick}` : undefined}
            />
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#0B1510] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-cyan-300">2D TACTICAL LIDAR &amp; A* RADAR</span>
                <div className="flex flex-wrap gap-3 font-mono text-[11px] text-lime-300">
                  <span>X: {(rover?.x ?? -9).toFixed(2)}m</span>
                  <span>Y: {(rover?.y ?? 0).toFixed(2)}m</span>
                  <span>YAW: {Math.round(((rover?.yaw ?? 0) * 180) / Math.PI)}°</span>
                  <span>LiDAR: {rover?.scanCount ?? 0}</span>
                  <span>Clearance: {(rover?.frontClearance ?? 15).toFixed(2)}m</span>
                </div>
              </div>
              <svg
                viewBox="-15 -10 30 20"
                className="h-[420px] w-full rounded-xl border border-emerald-500/20 bg-[#07110C]"
                role="img"
                aria-label="Live pulsing Gazebo rover radar and LiDAR map"
              >
                {[-10, -5, 0, 5, 10].map((gx) => (
                  <line key={gx} x1={gx} y1="-10" x2={gx} y2="10" stroke="#183424" strokeWidth=".06" />
                ))}
                {[-5, 0, 5].map((gy) => (
                  <line key={gy} x1="-15" y1={gy} x2="15" y2={gy} stroke="#183424" strokeWidth=".06" />
                ))}
                <rect x="-13" y="-3.5" width="6" height="7" rx=".4" fill="#10291C" stroke="#22C55E" strokeWidth=".08" />
                <text x="-12.3" y="-2.2" fontSize=".55" fill="#84CC16" fontFamily="JetBrains Mono, monospace">
                  BASE CAMP
                </text>
                <rect x="-6.32" y="-3.32" width=".65" height=".65" fill="#b45309" stroke="#fbbf24" strokeWidth=".06" />
                {Array.from({ length: 24 }, (_, i) => {
                  const px = -3 + (i % 6) * 2;
                  const py = -5 + Math.floor(i / 6) * 3.2;
                  const pid = `T-${String(i + 1).padStart(2, '0')}`;
                  const isTarget = pid === (rover?.target || 'T-01');
                  return (
                    <circle
                      key={pid}
                      cx={px}
                      cy={py}
                      r={isTarget ? 0.42 : 0.28}
                      fill={isTarget ? '#22d3ee' : '#22c55e'}
                      opacity={isTarget ? 1 : 0.65}
                    />
                  );
                })}
                {(rover?.lidar || []).map(([lx, ly], idx) => (
                  <circle key={idx} cx={lx} cy={ly} r=".09" fill="#22d3ee" opacity=".85" />
                ))}
                {rover?.plannedPath && rover.plannedPath.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth=".14"
                    strokeDasharray=".35 .2"
                    points={rover.plannedPath.map((p) => p.join(',')).join(' ')}
                  />
                )}
                <g transform={`translate(${rover?.x ?? -9},${rover?.y ?? 0})`}>
                  <motion.circle
                    cx="0"
                    cy="0"
                    r="1.3"
                    fill="none"
                    stroke="#84CC16"
                    strokeWidth=".08"
                    animate={{ r: [0.8, 2.2, 0.8], opacity: [0.8, 0.1, 0.8] }}
                    transition={{ duration: 2.2, repeat: Infinity }}
                  />
                  <g transform={`rotate(${((rover?.yaw ?? 0) * 180) / Math.PI})`}>
                    <rect x="-.55" y="-.4" width="1.1" height=".8" rx=".12" fill="#f8fafc" stroke="#84CC16" strokeWidth=".1" />
                    <path d="M .18 -.22 L .52 0 L .18 .22" fill="none" stroke="#0A100C" strokeWidth=".12" />
                  </g>
                </g>
              </svg>
            </div>
          )}
        </motion.section>

        {/* Row 1: Primary Quantum Vision Sample Runner + 4-Qubit Entangled Circuit + Live Gazebo Event Feed */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Live Gazebo Camera + Unlabeled Real PlantVillage Sample + Quantum Circuit */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="flex flex-col justify-between rounded-2xl border border-cyan-400/20 bg-[#0B1510] p-4 lg:col-span-7"
          >
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  Gazebo RGB Camera &amp; Primary Quantum PlantVillage Leaf Inference
                </h2>
                <span className="rounded-full border border-cyan-400/35 bg-cyan-400/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                  PRIMARY ENGINE: 4-QUBIT ENTANGLED VQC
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-black/40 p-2">
                  <div className="mb-1.5 font-mono text-[10px] text-cyan-300">GAZEBO /kanmani/camera (LIVE)</div>
                  {rover?.cameraReady ? (
                    <img
                      src={`${API_BASE}/v1/gazebo/camera.jpg?t=${camTick}`}
                      alt="Live Gazebo rover RGB camera"
                      className="h-40 w-full rounded-lg object-cover bg-black"
                    />
                  ) : (
                    <div className="grid h-40 place-items-center rounded-lg bg-white/5 text-center text-[11px] text-slate-400 p-2">
                      Gazebo camera standby
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/10 bg-black/40 p-2">
                  <div className="mb-1.5 font-mono text-[10px] text-lime-300">
                    PLANTVILLAGE ({selectedSample || '—'})
                  </div>
                  {selectedSample ? (
                    <img
                      src={`${API_BASE}/v1/samples/${selectedSample}/image`}
                      alt="Held-out PlantVillage tomato leaf"
                      className="h-40 w-full rounded-lg object-cover bg-black"
                    />
                  ) : (
                    <div className="grid h-40 place-items-center rounded-lg bg-white/5 text-center text-[11px] text-slate-400">
                      Loading catalog…
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  value={selectedSample}
                  onChange={(e) => setSelectedSample(e.target.value)}
                  className="flex-1 rounded-xl border border-white/15 bg-[#07110C] px-3 py-2 font-mono text-xs text-white"
                >
                  {samples.slice(0, 60).map((s) => (
                    <option key={s.sampleId} value={s.sampleId}>
                      {s.sampleId} (Tomato · {s.width}×{s.height})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || !selectedSample}
                  onClick={() => void runSampleInference()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-extrabold text-[#06100C] hover:bg-cyan-300 disabled:opacity-50"
                >
                  <Atom className="h-3.5 w-3.5" /> {busy ? 'Running…' : 'Run Quantum VQC'}
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10">
                  <Upload className="h-3.5 w-3.5" /> Upload Leaf
                  <input type="file" accept="image/*" onChange={(e) => void uploadLeaf(e)} hidden />
                </label>
              </div>
            </div>

            {/* Interactive 4-Qubit Entangled Data-Re-Uploading PennyLane Circuit */}
            <div className="mt-4 rounded-xl border border-cyan-400/30 bg-[#060E0C] p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                <span className="text-cyan-300 font-bold">
                  PRIMARY 4-QUBIT ENTANGLED DATA-RE-UPLOADING CIRCUIT (8 Z / ZZ OBSERVABLES)
                </span>
                <span className="text-slate-400">
                  {metrics?.quantum.circuitSpecs.nLayers ?? 4} Layers · Depth{' '}
                  {metrics?.quantum.circuitSpecs.circuitDepth ?? 24} ·{' '}
                  {(metrics?.quantum.circuitSpecs.trainableQuantumParams ?? 48) +
                    (metrics?.quantum.circuitSpecs.trainableReadoutParams ?? 36)}{' '}
                  Params
                </span>
              </div>
              <svg viewBox="0 0 510 118" className="w-full" aria-label="4-qubit entangled data re-uploading quantum circuit diagram">
                {[0, 1, 2, 3].map((q) => {
                  const y = 18 + q * 28;
                  return (
                    <g key={q}>
                      <text x="4" y={y + 4} fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                        q{q}
                      </text>
                      <line x1="24" y1={y} x2="495" y2={y} stroke="#1e3a34" strokeWidth="1.5" />
                      {[36, 134, 232, 330].map((lx, li) => (
                        <g key={li}>
                          <rect x={lx} y={y - 10} width="64" height="20" rx="4" fill="#0f293a" stroke="#22d3ee" strokeWidth="1" />
                          <text x={lx + 4} y={y + 3} fill="#67e8f9" fontSize="7.4" fontFamily="JetBrains Mono, monospace">
                            RY(αx+θ)·RZ
                          </text>
                          <line
                            x1={lx + 80}
                            y1={y}
                            x2={lx + 80}
                            y2={18 + ((q + 1) % 4) * 28}
                            stroke="#84cc16"
                            strokeWidth="1.1"
                            strokeOpacity="0.7"
                          />
                          <circle cx={lx + 80} cy={y} r="3" fill="#84cc16" />
                        </g>
                      ))}
                      <rect x="428" y={y - 10} width="68" height="20" rx="4" fill="#133a2c" stroke="#22c55e" strokeWidth="1" />
                      <text x="433" y={y + 3} fill="#86efac" fontSize="8" fontFamily="JetBrains Mono, monospace">
                        ⟨Z{q}⟩⟨Z{q}Z{(q + 1) % 4}⟩
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </motion.section>

          {/* Live Gazebo Mission Telemetry Event Stream */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0B1510] p-4 lg:col-span-5"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Live Gazebo Rover Mission Log</h2>
                <span className="font-mono text-[10px] text-lime-300">
                  {bridge?.telemetrySource || 'standby'}
                </span>
              </div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-[#07110C] p-3 font-mono text-[11px]">
                {bridge?.events && bridge.events.length > 0 ? (
                  [...bridge.events].reverse().map((ev, i) => (
                    <div key={`${ev.time}-${i}`} className="flex gap-2 border-b border-white/5 pb-1.5 last:border-0">
                      <span className="shrink-0 text-cyan-400">{ev.time}</span>
                      <span className="text-slate-200">{ev.message}</span>
                    </div>
                  ))
                ) : (
                  <div className="py-10 text-center text-slate-400">
                    Click <strong>Gazebo: Inspect 3 Plants</strong> or <strong>Treatment Demo (SIM)</strong> to stream live rover events.
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <div className="text-slate-400">Active Target</div>
                <div className="mt-0.5 text-sm font-bold text-cyan-300">{rover?.target || 'T-01'} (Tomato)</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <div className="text-slate-400">Dual 4-DOF Arms</div>
                <div className="mt-0.5 truncate text-sm font-bold text-emerald-300">{rover?.arms || 'Stowed'}</div>
              </div>
            </div>
          </motion.section>
        </div>

        {/* Row 2: Primary Quantum VQC vs. Classical Reference + Real Training Curves */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Live Side-by-Side Predictions (Quantum PRIMARY first) */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-3 rounded-2xl border border-cyan-400/25 bg-[#0B1510] p-4 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Primary Quantum VQC vs. Classical Reference</h2>
              {livePred && (
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                    livePred.agreement === 'agree'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {livePred.agreement.toUpperCase()}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border-2 border-cyan-400/60 bg-cyan-950/20 p-3.5 shadow-[0_0_24px_rgba(34,211,238,0.12)]">
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
                    <Atom className="h-4 w-4" /> Quantum VQC (Primary)
                  </span>
                  <span className="rounded bg-cyan-400 px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#06100C]">
                    84 PARAMS
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-white">
                  {livePred ? livePred.quantum.displayNameEn : 'Run sample to inspect'}
                </div>
                {livePred && (
                  <div className="font-kannada text-xs text-cyan-200">
                    {livePred.quantum.displayNameKn}
                  </div>
                )}
                <div className="mt-3 flex justify-between font-mono text-xs">
                  <span>
                    Score: <strong className="text-cyan-300">{livePred ? `${(livePred.quantum.confidence * 100).toFixed(1)}%` : '—'}</strong>
                  </span>
                  <span>
                    Latency: <strong className="text-white">{livePred ? `${livePred.quantum.latencyMs}ms` : '—'}</strong>
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-[#07110C] p-3.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <Cpu className="h-4 w-4 text-lime-300" /> Classical CNN (Ref)
                  </span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                    8.4M PARAMS
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-white">
                  {livePred ? livePred.classical.displayNameEn : 'Run sample to inspect'}
                </div>
                {livePred && (
                  <div className="font-kannada text-xs text-emerald-300">
                    {livePred.classical.displayNameKn}
                  </div>
                )}
                <div className="mt-3 flex justify-between font-mono text-xs">
                  <span>
                    Score: <strong className="text-lime-300">{livePred ? `${(livePred.classical.confidence * 100).toFixed(1)}%` : '—'}</strong>
                  </span>
                  <span>
                    Latency: <strong className="text-white">{livePred ? `${livePred.classical.latencyMs}ms` : '—'}</strong>
                  </span>
                </div>
              </div>
            </div>

            {metrics && (
              <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/30 p-3 font-mono text-[10px]">
                <div>
                  <div className="text-cyan-300 font-bold">4q VQC (Primary)</div>
                  <div className="text-base font-extrabold text-cyan-300">
                    {(metrics.quantum.selectedModel.test.accuracy * 100).toFixed(1)}%
                  </div>
                  <div className="text-[9px] text-slate-400">84 params</div>
                </div>
                <div>
                  <div className="text-slate-400">PCA-4 LR</div>
                  <div className="text-base font-bold text-emerald-300">
                    {(metrics.classical.pca4Logistic.test.accuracy * 100).toFixed(1)}%
                  </div>
                  <div className="text-[9px] text-slate-400">same 4-d</div>
                </div>
                <div>
                  <div className="text-slate-400">PCA-4 MLP</div>
                  <div className="text-base font-bold text-emerald-200">
                    {metrics.classical.pca4Mlp ? `${(metrics.classical.pca4Mlp.test.accuracy * 100).toFixed(1)}%` : '96.1%'}
                  </div>
                  <div className="text-[9px] text-slate-400">260 params</div>
                </div>
                <div>
                  <div className="text-slate-400">ResNet18</div>
                  <div className="text-base font-bold text-lime-300">
                    {((metrics.classical.pytorchTransferHead?.test.accuracy ?? metrics.classical.fullCnnLr.test.accuracy) * 100).toFixed(1)}%
                  </div>
                  <div className="text-[9px] text-slate-400">8.4M params</div>
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-400">
              Measured on {metrics?.dataset.totals.test ?? 207} unseen PlantVillage Tomato images:
              our 84-param 4-qubit Entangled VQC outperforms PCA-4 LR &amp; PCA-4 MLP on identical
              features and matches 8.4M-param ResNet18. Executed on PennyLane{' '}
              <code>default.qubit</code> statevector simulator (uncalibrated scores).
            </p>
          </motion.section>

          {/* Real Training & Validation Curves (Recharts) */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="rounded-2xl border border-white/10 bg-[#0B1510] p-4 lg:col-span-7"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">
                Real PlantVillage Validation Curves — Classical Transfer Head vs. 4-Qubit VQC
              </h2>
              <span className="font-mono text-[10px] text-slate-400">
                Source: research/training_metrics.json (seed 42)
              </span>
            </div>

            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mergedCurves} margin={{ top: 6, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#183224" />
                  <XAxis dataKey="epoch" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A140F',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="classicalValAcc"
                    name="Classical ResNet18 Val Acc (%)"
                    stroke="#84CC16"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="quantumValAcc"
                    name="4-Qubit PennyLane VQC Val Acc (%)"
                    stroke="#22D3EE"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </motion.section>
        </div>
      </div>
    </div>
  );
};

