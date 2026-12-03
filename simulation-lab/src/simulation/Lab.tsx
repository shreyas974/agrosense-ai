'use client';
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Download,
  Leaf,
  FlaskConical,
  Activity,
  Check,
  ChevronRight,
  Tractor,
  Volume2,
  VolumeX,
  Upload,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Wifi,
  WifiOff,
  Camera,
  Map as MapIcon,
  Box as CubeIcon,
  Cpu,
  Atom,
  Radio,
} from 'lucide-react';
import Scene, { type GazeboLiveMirror } from './Scene';
import { Simulation, labels, models } from './engine';
import {
  labelForClass,
  speakKanmaniReport,
  type KanmaniLang,
  type KanmaniVoice,
} from './kanmani';
import {
  checkInferenceHealth,
  DEFAULT_INFERENCE_URL,
  fetchPublicSamples,
  predictSampleById,
  predictUploadedImage,
  type InferenceHealth,
  type PublicSample,
} from './inferenceClient';
import {
  fetchBenchmarkMetrics,
  fetchKanmaniAudioBlob,
  KanmaniWsClient,
  triggerGazeboMission,
  type BenchmarkReport,
  type BridgeStateSnapshot,
} from './wsClient';

class ViewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="loading">
        3D WebGL viewport unavailable in this browser. Switch to the 2D LiDAR Map or Camera view;
        all rover controls, ML diagnostics, and Kanmani audio remain active.
      </div>
    ) : (
      this.props.children
    );
  }
}

const fmtTime = (t: number) =>
  `${Math.floor(t / 60).toString().padStart(2, '0')}:${Math.floor(t % 60).toString().padStart(2, '0')}`;

const FIVE_STAGES = [
  { key: 'FIELD_SCAN', num: 1, title: 'Field Scan', sub: 'Navigate & capture' },
  { key: 'DISEASE_DETECTION', num: 2, title: 'Detect', sub: 'CNN vs Quantum' },
  { key: 'RETURN_TO_CAMP', num: 3, title: 'Return to Camp', sub: 'Dock & report' },
  { key: 'MEDICINE_PREP', num: 4, title: 'Mix Formula', sub: 'SIMULATED mix' },
  { key: 'DEPLOY_TREATMENT', num: 5, title: 'Treat Plant', sub: 'SIMULATED spray' },
] as const;

export default function Lab() {
  const ref = useRef<Simulation | null>(null);
  if (!ref.current) {
    const instance = new Simulation();
    instance.requireConfirmation = true;
    ref.current = instance;
  }
  const sim = ref.current;

  const [, update] = useState(0);
  const repaint = useCallback(() => update((n) => n + 1), []);

  const [viewMode, setViewMode] = useState<'3d' | 'map' | 'camera'>('3d');
  const [rate, setRate] = useState(1);
  const [error, setError] = useState('');
  const [health, setHealth] = useState<InferenceHealth | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkReport | null>(null);
  const [samples, setSamples] = useState<PublicSample[]>([]);
  const [chosenSample, setChosenSample] = useState<string>('');
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [inferBusy, setInferBusy] = useState(false);

  // Unified FastAPI WebSocket bridge state
  const [wsConnected, setWsConnected] = useState(false);
  const [bridgeState, setBridgeState] = useState<BridgeStateSnapshot | null>(null);
  const wsClientRef = useRef<KanmaniWsClient | null>(null);
  const [camTick, setCamTick] = useState(0);

  // Kanmani Audio Player state
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voiceEngineStatus, setVoiceEngineStatus] = useState(
    'Ready · Neural TTS (/api/speak) + Web Speech fallback'
  );
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenKeyRef = useRef<string>('');
  const lastSyncRef = useRef<number>(0);

  const refreshBackend = useCallback(async () => {
    const [h, bm] = await Promise.all([checkInferenceHealth(), fetchBenchmarkMetrics()]);
    setHealth(h);
    if (bm) setBenchmark(bm);
    if (h && h.status === 'ok') {
      const list = await fetchPublicSamples();
      setSamples(list);
      if (list.length > 0) {
        setChosenSample((prev) => prev || list[0].sampleId);
      }
    } else {
      setSamples([]);
    }
  }, []);

  useEffect(() => {
    void refreshBackend();
    const client = new KanmaniWsClient(
      (snap) => {
        setBridgeState(snap);
        if (snap.benchmark) setBenchmark(snap.benchmark);
      },
      (connected) => setWsConnected(connected)
    );
    wsClientRef.current = client;
    client.connect();
    return () => {
      client.close();
      wsClientRef.current = null;
    };
  }, [refreshBackend]);

  // Refresh Gazebo live camera frame while viewing Camera tab & Gazebo camera is active
  useEffect(() => {
    if (viewMode !== 'camera' || !bridgeState?.rover?.cameraReady) return;
    const id = setInterval(() => setCamTick((t) => t + 1), 650);
    return () => clearInterval(id);
  }, [viewMode, bridgeState?.rover?.cameraReady]);

  // Fixed-timestep browser simulation loop + throttled telemetry sync to /ws/kanmani
  useEffect(() => {
    let previous = performance.now(),
      acc = 0,
      paint = 0;
    const id = setInterval(() => {
      const now = performance.now();
      acc += Math.min((now - previous) / 1000, 0.2) * rate;
      previous = now;
      while (acc >= 1 / 30) {
        sim.tick(1 / 30);
        acc -= 1 / 30;
      }
      if (now - paint >= 100) {
        repaint();
        paint = now;
        if (sim.active && wsClientRef.current && now - lastSyncRef.current >= 450) {
          lastSyncRef.current = now;
          wsClientRef.current.send({
            type: 'sync_telemetry',
            data: {
              phase: sim.phase,
              x: sim.position.x,
              y: sim.position.z,
              z: sim.position.z,
              yaw: Math.PI / 2 - sim.heading,
              distance: sim.distance,
              target: sim.target,
              moistureIndexSimulated: sim.observedMoisture,
              batchPct: sim.batch,
              dosePct: sim.dose,
              confirmationGranted: sim.confirmationGranted,
              events: sim.events.slice(-10).map((e) => ({ time: fmtTime(e.time), message: e.message })),
            },
          });
        }
      }
    }, 16);
    return () => clearInterval(id);
  }, [rate, sim, repaint]);

  const gazeboLive = Boolean(bridgeState?.gazeboConnected);

  const gazeboMirror: GazeboLiveMirror | null = useMemo(() => {
    if (!gazeboLive || !bridgeState) return null;
    return {
      connected: true,
      x: bridgeState.rover.x,
      y: bridgeState.rover.y,
      yaw: bridgeState.rover.yaw,
      target: bridgeState.rover.target,
      phase: bridgeState.rover.phase,
      plannedPath: bridgeState.rover.plannedPath || [],
    };
  }, [gazeboLive, bridgeState]);

  // Unified display metrics (prioritizes live Gazebo when connected, else browser 3D simulation)
  const localReport = sim.getKanmaniReport();
  const activeReport =
    gazeboLive && bridgeState?.kanmani ? bridgeState.kanmani : localReport;

  const activeStageKey = useMemo(() => {
    if (gazeboLive && bridgeState) return bridgeState.stage;
    const phaseMap: Record<string, string> = {
      idle: 'IDLE',
      outbound: 'FIELD_SCAN',
      scanning: 'FIELD_SCAN',
      analyzing: 'DISEASE_DETECTION',
      returning: 'RETURN_TO_CAMP',
      awaiting_confirmation: 'RETURN_TO_CAMP',
      mixing: 'MEDICINE_PREP',
      delivering: 'DEPLOY_TREATMENT',
      treating: 'DEPLOY_TREATMENT',
      complete: 'MISSION_COMPLETE',
      stopped: 'EMERGENCY_STOP',
    };
    return phaseMap[sim.phase] || 'IDLE';
  }, [gazeboLive, bridgeState, sim.phase]);

  const activeStageIdx = FIVE_STAGES.findIndex((s) => s.key === activeStageKey);

  // Unified diagnosis card source (live FastAPI prediction from browser OR Gazebo inspection OR synthetic)
  const livePred = bridgeState?.prediction ?? sim.pendingLivePrediction;
  const diag = sim.diagnosis;

  const classicalView = useMemo(() => {
    if (livePred) {
      return {
        source: 'Live PlantVillage ResNet18',
        clsEn: livePred.classical.displayNameEn,
        clsKn: livePred.classical.displayNameKn,
        confidence: livePred.classical.confidence,
        latencyMs: livePred.classical.latencyMs,
        probs: livePred.classical.probabilities,
      };
    }
    if (diag) {
      return {
        source: diag.source === 'live-plantvillage' ? 'Live PlantVillage ResNet18' : 'Synthetic Fixture',
        clsEn: labelForClass(diag.classicalClass, 'en'),
        clsKn: labelForClass(diag.classicalClass, 'kn'),
        confidence: diag.classicalScore,
        latencyMs: diag.classicalLatencyMs,
        probs: null,
      };
    }
    return null;
  }, [livePred, diag]);

  const quantumView = useMemo(() => {
    if (livePred) {
      return {
        source: 'Live 4-Qubit PennyLane VQC',
        clsEn: livePred.quantum.displayNameEn,
        clsKn: livePred.quantum.displayNameKn,
        confidence: livePred.quantum.confidence,
        latencyMs: livePred.quantum.latencyMs,
        probs: livePred.quantum.probabilities,
      };
    }
    if (diag) {
      return {
        source: diag.source === 'live-plantvillage' ? 'Live 4-Qubit PennyLane VQC' : 'Synthetic Fixture',
        clsEn: labelForClass(diag.quantumClass, 'en'),
        clsKn: labelForClass(diag.quantumClass, 'kn'),
        confidence: diag.quantumScore,
        latencyMs: diag.quantumLatencyMs,
        probs: null,
      };
    }
    return null;
  }, [livePred, diag]);

  const agreementStatus = livePred?.agreement ?? diag?.agreement ?? null;
  const uncertaintyReason = livePred?.uncertaintyReason ?? diag?.uncertaintyReason ?? null;

  const setLang = (lang: KanmaniLang) => {
    sim.kanmaniLang = lang;
    wsClientRef.current?.send({ type: 'set_config', lang, voice: sim.kanmaniVoice });
    repaint();
  };

  const setVoice = (voice: KanmaniVoice) => {
    sim.kanmaniVoice = voice;
    wsClientRef.current?.send({ type: 'set_config', lang: sim.kanmaniLang, voice });
    repaint();
  };

  const playKanmaniAudio = useCallback(
    async (spokenText: string, lang: KanmaniLang, voice: KanmaniVoice) => {
      setAudioBusy(true);
      try {
        const neural = await fetchKanmaniAudioBlob(spokenText, lang, voice);
        if (neural) {
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return neural.url;
          });
          setVoiceEngineStatus(`Neural TTS · ${neural.voiceId}`);
          setTimeout(() => {
            void audioElRef.current?.play().catch(() => {});
          }, 40);
          return;
        }
        // Seamless offline Web Speech API fallback
        const res = speakKanmaniReport({
          stage: 'STAGE_3_RETURN_TO_CAMP',
          lang,
          voice,
          persona: voice === 'FEMALE' ? 'Kanmani (Female)' : 'Field Operator (Male)',
          displayText: spokenText,
          spokenText,
          spokenLangCode: lang === 'en' ? 'en-IN' : 'kn-IN',
          actionBlock: {
            state: 'STAGE_3_RETURN_TO_CAMP',
            voice,
            lang: lang === 'kn' ? 'kn' : 'en',
            disease: '[AWAITING_TELEMETRY]',
            action: 'SPEAK',
          },
        });
        setVoiceEngineStatus(`Web Speech fallback · ${res.voiceUsed}`);
      } finally {
        setAudioBusy(false);
      }
    },
    []
  );

  // Auto-speak when stage transitions
  useEffect(() => {
    const key = `${activeStageKey}:${activeReport.actionBlock.disease}:${activeReport.actionBlock.action}`;
    if (autoSpeak && activeStageKey !== 'IDLE' && lastSpokenKeyRef.current !== key) {
      lastSpokenKeyRef.current = key;
      void playKanmaniAudio(activeReport.spokenText, sim.kanmaniLang, sim.kanmaniVoice);
    }
  }, [autoSpeak, activeStageKey, activeReport, sim.kanmaniLang, sim.kanmaniVoice, playKanmaniAudio]);

  const handleRunLiveSample = async () => {
    if (!chosenSample) return;
    setError('');
    setInferBusy(true);
    setUploadedPreviewUrl(null);
    try {
      const pred = await predictSampleById(
        chosenSample,
        sim.target,
        sim.kanmaniLang,
        sim.kanmaniVoice
      );
      sim.queueLivePrediction(pred);
      if (!sim.active) sim.start();
      repaint();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Live PlantVillage inference failed.');
    } finally {
      setInferBusy(false);
    }
  };

  const handleUploadLeaf = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setInferBusy(true);
    const localPreview = URL.createObjectURL(file);
    setUploadedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return localPreview;
    });
    try {
      const pred = await predictUploadedImage(file, sim.target, sim.kanmaniLang, sim.kanmaniVoice);
      sim.queueLivePrediction(pred);
      if (!sim.active) sim.start();
      repaint();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Uploaded leaf inference failed.');
    } finally {
      setInferBusy(false);
    }
  };

  const handleGazeboCommand = async (mode: 'inspect' | 'start' | 'stop') => {
    setError('');
    try {
      const res = await triggerGazeboMission(mode);
      if (!res.ok) setError(`Gazebo controller: ${res.detail}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach Gazebo bridge.');
    }
  };

  const exportRun = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            schemaVersion: '1.0',
            telemetrySource: gazeboLive ? 'gazebo-live' : 'browser-sim',
            target: gazeboLive ? bridgeState?.rover.target : sim.target,
            stage: activeStageKey,
            prediction: livePred,
            benchmark,
            kanmaniReport: activeReport,
            events: gazeboLive ? bridgeState?.events : sim.events,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kanmani-agrosense-mission.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const liveOnline = health?.status === 'ok';
  const roverX = gazeboLive && bridgeState ? bridgeState.rover.x : sim.position.x;
  const roverZ = gazeboLive && bridgeState ? bridgeState.rover.y : sim.position.z;
  const roverYawDeg =
    gazeboLive && bridgeState
      ? Math.round((bridgeState.rover.yaw * 180) / Math.PI)
      : Math.round(((Math.PI / 2 - sim.heading) * 180) / Math.PI);
  const activeBatchPct = gazeboLive && bridgeState ? bridgeState.batchPct : sim.batch;
  const activeDosePct = gazeboLive && bridgeState ? bridgeState.dosePct : sim.dose;
  const activeEvents =
    gazeboLive && bridgeState?.events?.length
      ? bridgeState.events
      : sim.events.map((e) => ({ time: fmtTime(e.time), message: e.message }));

  const activeSampleId =
    bridgeState?.sample?.sampleId || livePred?.sampleId || chosenSample || null;
  const sampleImageSrc = uploadedPreviewUrl
    ? uploadedPreviewUrl
    : liveOnline && activeSampleId
      ? `${DEFAULT_INFERENCE_URL}/v1/samples/${activeSampleId}/image`
      : null;

  return (
    <main className="cc-root">
      {/* ── TOP CONTROL BAR ── */}
      <header className="cc-topbar">
        <div className="cc-brand-group">
          <a className="cc-brand" href="/" aria-label="Kanmani AgroSense home">
            <span className="cc-logo-mark">
              <Leaf size={20} />
            </span>
            <div>
              <strong>
                Kanmani <span className="cc-kn-mark">ಕಣ್ಮಣಿ</span>
              </strong>
              <span className="cc-brand-sub">AgroSense Autonomous Robotics Command Center</span>
            </div>
          </a>
        </div>

        <div className="cc-bar-controls">
          <div className="seg-group" role="group" aria-label="Language toggle">
            {(['en', 'kn', 'both'] as const).map((code) => (
              <button
                key={code}
                className={sim.kanmaniLang === code ? 'seg active' : 'seg'}
                onClick={() => setLang(code)}
                aria-pressed={sim.kanmaniLang === code}
              >
                {code === 'en' ? 'English' : code === 'kn' ? 'ಕನ್ನಡ' : 'EN + KN'}
              </button>
            ))}
          </div>

          <div className="seg-group" role="group" aria-label="Voice gender switch">
            <button
              className={sim.kanmaniVoice === 'FEMALE' ? 'seg active' : 'seg'}
              onClick={() => setVoice('FEMALE')}
              aria-pressed={sim.kanmaniVoice === 'FEMALE'}
            >
              Female · Kanmani
            </button>
            <button
              className={sim.kanmaniVoice === 'MALE' ? 'seg active' : 'seg'}
              onClick={() => setVoice('MALE')}
              aria-pressed={sim.kanmaniVoice === 'MALE'}
            >
              Male · Operator
            </button>
          </div>

          <div className="cc-badges">
            <span className={`status-chip ${wsConnected ? 'chip-ok' : 'chip-warn'}`}>
              {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
              {wsConnected ? 'WS Live' : 'WS Offline'}
            </span>
            <span className={`status-chip ${gazeboLive ? 'chip-lime' : 'chip-neutral'}`}>
              <Radio size={12} />
              {gazeboLive ? 'Gazebo Rover Live' : 'Browser 3D Sim'}
            </span>
            <span className={`status-chip ${liveOnline ? 'chip-ok' : 'chip-warn'}`}>
              {liveOnline ? 'PlantVillage ML' : 'Fixture Mode'}
            </span>
            <button
              className="quiet small-btn"
              onClick={() => void refreshBackend()}
              title="Re-sync FastAPI & PlantVillage catalog"
            >
              <RefreshCw size={12} />
            </button>
          </div>
        </div>
      </header>

      {/* ── HERO HEADING + QUICK ACTIONS ── */}
      <section className="cc-hero">
        <div>
          <h1>
            Precision Field <em>Intelligence</em> &amp; Autonomous Rover Control.
          </h1>
          <p>
            Closed-loop 5-stage crop workflow connecting Gazebo Harmonic physics, PlantVillage
            Classical CNN vs. 4-qubit PennyLane VQC inference, and bilingual Kannada/English voice
            reporting.
          </p>
        </div>
        <div className="cc-hero-actions">
          <button
            className="lime-btn"
            disabled={audioBusy}
            onClick={() =>
              void playKanmaniAudio(activeReport.spokenText, sim.kanmaniLang, sim.kanmaniVoice)
            }
          >
            <Volume2 size={15} /> {audioBusy ? 'Synthesizing…' : 'Speak Report'}
          </button>
          <button className="quiet" onClick={exportRun}>
            <Download size={15} /> Export JSON
          </button>
        </div>
      </section>

      {/* ── 5-STAGE AUTONOMOUS MISSION TIMELINE ── */}
      <section className="cc-timeline-card" aria-label="Autonomous 5-stage mission pipeline">
        <div className="cc-timeline-head">
          <div>
            <span className="eyebrow">CLOSED-LOOP PIPELINE</span>
            <h2>5-Stage Autonomous Mission Timeline</h2>
          </div>
          <div className="cc-progress-pills">
            <span>
              <FlaskConical size={13} /> Mix (SIMULATED):{' '}
              <strong>{activeBatchPct.toFixed(0)}%</strong>
            </span>
            <span>
              <Activity size={13} /> Dispense (SIMULATED):{' '}
              <strong>{activeDosePct.toFixed(0)}%</strong>
            </span>
          </div>
        </div>
        <ol className="cc-stepper">
          {FIVE_STAGES.map((st, idx) => {
            const done = activeStageKey === 'MISSION_COMPLETE' || (activeStageIdx > idx && activeStageIdx >= 0);
            const active = activeStageKey === st.key;
            return (
              <li
                key={st.key}
                className={done ? 'step-item done' : active ? 'step-item active' : 'step-item'}
              >
                <span className="step-badge">{done ? <Check size={13} /> : st.num}</span>
                <div>
                  <strong>{st.title}</strong>
                  <small>{st.sub}</small>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          <AlertTriangle size={15} /> {error}
        </div>
      )}

      {/* ── MAIN WORKSPACE: SIMULATION VIEWPORT + DATASET & GAZEBO PANEL ── */}
      <div className="cc-main-grid">
        <section className="cc-card viewport-card">
          <div className="cc-card-head">
            <div className="view-tabs" role="tablist" aria-label="Simulation views">
              <button
                className={viewMode === '3d' ? 'vtab active' : 'vtab'}
                onClick={() => setViewMode('3d')}
              >
                <CubeIcon size={14} /> 3D Rover Field
              </button>
              <button
                className={viewMode === 'map' ? 'vtab active' : 'vtab'}
                onClick={() => setViewMode('map')}
              >
                <MapIcon size={14} /> 2D LiDAR &amp; Route Map
              </button>
              <button
                className={viewMode === 'camera' ? 'vtab active' : 'vtab'}
                onClick={() => setViewMode('camera')}
              >
                <Camera size={14} /> Gazebo RGB &amp; Dataset Leaf
              </button>
            </div>
            <span className="muted-tag">
              {gazeboLive
                ? `Gazebo Physical Pose · LiDAR ${bridgeState?.rover.scanCount ?? 0} scans · ${bridgeState?.rover.replans ?? 0} replans`
                : 'Browser 3D Kinematics · Field A (24 Tomato Plants)'}
            </span>
          </div>

          <div className="cc-viewport-stage">
            {viewMode === '3d' && (
              <ViewBoundary>
                <Scene
                  sim={sim}
                  gazebo={gazeboMirror}
                  onSelect={(id) => {
                    sim.select(id);
                    repaint();
                  }}
                />
              </ViewBoundary>
            )}

            {viewMode === 'map' && (
              <div className="lidar-map-wrap">
                <svg viewBox="-15 -10 30 20" role="img" aria-label="2D rover field and LiDAR map">
                  <rect x="-15" y="-10" width="30" height="20" fill="#dbe4d5" />
                  <rect x="-13" y="-3.5" width="6" height="7" rx=".4" fill="#b7c8bc" />
                  <rect x="-12.5" y="-3" width="3" height="2" rx=".2" fill="#204d34" />
                  <text x="-12.3" y="-1.7" fontSize=".58" fill="#ffffff" fontWeight="600">
                    BASE CAMP
                  </text>
                  {sim.plants.map((p) => {
                    const isTarget =
                      p.id === (gazeboLive && bridgeState ? bridgeState.rover.target : sim.target);
                    return (
                      <g key={p.id} onClick={() => { sim.select(p.id); repaint(); }} style={{ cursor: 'pointer' }}>
                        <circle
                          cx={p.x}
                          cy={p.z}
                          r={isTarget ? 0.44 : 0.3}
                          fill={p.treated ? '#2e8b57' : isTarget ? '#b5e446' : '#4a7a56'}
                          stroke={isTarget ? '#173828' : 'none'}
                          strokeWidth=".09"
                        />
                      </g>
                    );
                  })}
                  {gazeboLive && (
                    <rect x="-6.32" y="-3.32" width=".65" height=".65" fill="#855a2b" />
                  )}
                  {(bridgeState?.rover.lidar || []).map(([lx, ly], idx) => (
                    <circle key={idx} cx={lx} cy={ly} r=".08" fill="#0d8a8c" opacity=".8" />
                  ))}
                  {((gazeboLive && bridgeState?.rover.plannedPath?.length)
                    ? bridgeState.rover.plannedPath
                    : sim.path.map((p) => [p.x, p.z])
                  ).length > 0 && (
                    <polyline
                      fill="none"
                      stroke="#e18f26"
                      strokeWidth=".14"
                      points={
                        gazeboLive && bridgeState?.rover.plannedPath?.length
                          ? bridgeState.rover.plannedPath.map((p) => p.join(',')).join(' ')
                          : [[sim.position.x, sim.position.z], ...sim.path.map((p) => [p.x, p.z])]
                              .map((p) => p.join(','))
                              .join(' ')
                      }
                    />
                  )}
                  <g transform={`translate(${roverX},${roverZ}) rotate(${roverYawDeg})`}>
                    <rect
                      x="-.55"
                      y="-.4"
                      width="1.1"
                      height=".8"
                      rx=".12"
                      fill="#ffffff"
                      stroke="#173828"
                      strokeWidth=".1"
                    />
                    <path d="M .18 -.22 L .52 0 L .18 .22" fill="none" stroke="#173828" strokeWidth=".12" />
                  </g>
                </svg>
              </div>
            )}

            {viewMode === 'camera' && (
              <div className="camera-split">
                <div className="cam-pane">
                  <span className="eyebrow">LIVE GAZEBO RGB CAMERA (/kanmani/camera)</span>
                  {gazeboLive && bridgeState?.rover.cameraReady ? (
                    <img
                      src={`${DEFAULT_INFERENCE_URL}/v1/gazebo/camera.jpg?t=${camTick}`}
                      alt="Live Gazebo rover RGB camera frame"
                    />
                  ) : (
                    <div className="cam-placeholder">
                      Gazebo RGB camera offline. Start <code>python3 simulation-lab/gazebo/run.py</code>{' '}
                      to stream live 640×480 rover vision frames here.
                    </div>
                  )}
                  <small>
                    Rendered Gazebo simulator view (domain unvalidated for real agronomic diagnosis).
                  </small>
                </div>
                <div className="cam-pane">
                  <span className="eyebrow">REAL PLANTVILLAGE HELD-OUT SAMPLE (UNLABELED)</span>
                  {sampleImageSrc ? (
                    <img src={sampleImageSrc} alt="Selected real PlantVillage tomato leaf sample" />
                  ) : (
                    <div className="cam-placeholder">
                      Start FastAPI inference on :8000 to preview real held-out PlantVillage images.
                    </div>
                  )}
                  <small>
                    Sample ID: <strong>{activeSampleId || 'None selected'}</strong> · Ground-truth
                    label withheld from inference.
                  </small>
                </div>
              </div>
            )}

            {/* Floating Glass Telemetry Overlay inspired by agrisensrefernce.mp4 */}
            <div className="glass-hud">
              <div className="hud-top">
                <span className="live-dot" />
                <strong>{gazeboLive ? 'Gazebo Physical Rover' : 'Kanmani AS-01'}</strong>
                <span className="hud-target">{gazeboLive ? bridgeState?.rover.target : sim.target}</span>
              </div>
              <div className="hud-grid">
                <div>
                  <small>COORDS</small>
                  <strong>
                    {roverX.toFixed(2)}, {roverZ.toFixed(2)} m
                  </strong>
                </div>
                <div>
                  <small>HEADING</small>
                  <strong>{roverYawDeg}°</strong>
                </div>
                <div>
                  <small>{gazeboLive ? 'CLEARANCE' : 'MOISTURE (SIM)'}</small>
                  <strong>
                    {gazeboLive
                      ? `${(bridgeState?.rover.frontClearance ?? 15).toFixed(2)} m`
                      : sim.observedMoisture !== null
                        ? sim.observedMoisture.toFixed(2)
                        : '—'}
                  </strong>
                </div>
              </div>
              <div className="hud-phase">
                {gazeboLive && bridgeState
                  ? bridgeState.rover.phase
                  : sim.paused
                    ? 'Paused'
                    : labels[sim.phase]}
              </div>
            </div>
          </div>

          {sim.phase === 'awaiting_confirmation' && (
            <div className="confirm-banner" role="alert">
              <div>
                <strong>
                  <ShieldCheck size={16} /> Stage 3/4 Explicit Operator Confirmation Required
                </strong>
                <p>
                  Docked at Base Camp. Assessment:{' '}
                  <strong>{labelForClass(sim.diagnosis?.predictedClass, 'en')}</strong> (
                  {labelForClass(sim.diagnosis?.predictedClass, 'kn')}). Authorize SIMULATED inert
                  mix {sim.diagnosis?.formulaCode ?? 'SIM-A'}?
                </p>
              </div>
              <div className="confirm-actions">
                <button
                  className="primary"
                  onClick={() => {
                    sim.confirmTreatment();
                    wsClientRef.current?.send({ type: 'confirm_treatment' });
                    repaint();
                  }}
                >
                  Confirm simulated treatment
                </button>
                <button
                  className="quiet"
                  onClick={() => {
                    sim.withholdTreatment();
                    wsClientRef.current?.send({ type: 'withhold_treatment' });
                    repaint();
                  }}
                >
                  Withhold
                </button>
              </div>
            </div>
          )}

          {/* Unified Rover Action Bar */}
          <div className="cc-controls-bar">
            {gazeboLive ? (
              <>
                <button className="primary" onClick={() => void handleGazeboCommand('inspect')}>
                  <Camera size={15} /> Gazebo: Inspect 3 Plants (Live ML)
                </button>
                <button className="quiet" onClick={() => void handleGazeboCommand('start')}>
                  <Tractor size={15} /> Gazebo: Treatment Demo
                </button>
                <button className="stop" onClick={() => void handleGazeboCommand('stop')}>
                  <Square size={14} /> Stop Gazebo
                </button>
              </>
            ) : (
              <>
                <button
                  className="primary"
                  disabled={sim.active || inferBusy || !liveOnline || !chosenSample}
                  onClick={() => void handleRunLiveSample()}
                >
                  <Play size={15} /> {inferBusy ? 'Running ML…' : 'Start PlantVillage Mission'}
                </button>
                <button
                  className="quiet"
                  disabled={sim.active}
                  onClick={() => {
                    sim.queueLivePrediction(null);
                    sim.start();
                    repaint();
                  }}
                >
                  Fixture Mission
                </button>
                <button
                  className="quiet"
                  disabled={!sim.active || sim.phase === 'awaiting_confirmation'}
                  onClick={() => {
                    sim.paused = !sim.paused;
                    repaint();
                  }}
                >
                  {sim.paused ? <Play size={15} /> : <Pause size={15} />}{' '}
                  {sim.paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  className="stop"
                  disabled={!sim.active}
                  onClick={() => {
                    sim.stop();
                    repaint();
                  }}
                >
                  <Square size={14} /> Stop
                </button>
              </>
            )}

            <label className="speed">
              Speed
              <select
                aria-label="Simulation speed"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
              >
                {[1, 2, 4, 8].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-label="Reset browser simulation"
              title="Reset simulation"
              className="icon-button"
              onClick={() => {
                sim.reset();
                setError('');
                repaint();
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </section>

        {/* ── RIGHT SIDEBAR: DATASET SAMPLE + KANMANI AUDIO COMMANDER ── */}
        <aside className="cc-side-stack">
          {/* Real PlantVillage Sample Preview Card */}
          <section className="cc-card pad">
            <div className="section-heading">
              <div>
                <span className="eyebrow">REAL CROP DATASET</span>
                <h2>PlantVillage Sample Preview</h2>
              </div>
              <span className="tag">{liveOnline ? `${samples.length} TEST` : 'OFFLINE'}</span>
            </div>

            <div className="sample-row">
              {sampleImageSrc ? (
                <img className="sample-thumb" src={sampleImageSrc} alt="Held-out PlantVillage tomato leaf" />
              ) : (
                <div className="sample-thumb empty-thumb">
                  <Leaf size={22} />
                </div>
              )}
              <div className="sample-meta">
                <label className="field-label">
                  Target plant
                  <select
                    value={sim.target}
                    disabled={sim.active}
                    onChange={(e) => {
                      sim.select(e.target.value);
                      repaint();
                    }}
                  >
                    {sim.plants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} · Row {Math.floor((Number(p.id.slice(2)) - 1) / 6) + 1}
                        {p.treated ? ' · Treated' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                {liveOnline && samples.length > 0 && (
                  <label className="field-label">
                    Held-out sample ID (unlabeled)
                    <select
                      value={chosenSample}
                      disabled={sim.active || inferBusy}
                      onChange={(e) => {
                        setChosenSample(e.target.value);
                        setUploadedPreviewUrl(null);
                      }}
                    >
                      {samples.slice(0, 40).map((s) => (
                        <option key={s.sampleId} value={s.sampleId}>
                          {s.sampleId} · {s.cropSpecies} ({s.width}×{s.height})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

            <div className="sample-actions">
              <label className="quiet upload-label">
                <Upload size={14} /> Upload Leaf Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={!liveOnline || sim.active || inferBusy}
                  onChange={(e) => void handleUploadLeaf(e)}
                  hidden
                />
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={sim.requireConfirmation}
                  disabled={sim.active}
                  onChange={(e) => {
                    sim.requireConfirmation = e.target.checked;
                    repaint();
                  }}
                />
                Confirm before Stage 4 mix
              </label>
            </div>
          </section>

          {/* Kanmani Audio Player & Bilingual Report Card */}
          <section className="cc-card pad kanmani-card">
            <div className="section-heading">
              <div>
                <span className="eyebrow">VOICE COMMANDER</span>
                <h2>Kanmani (ಕಣ್ಮಣಿ) Audio Player</h2>
              </div>
              <span className="tag">{activeReport.persona}</span>
            </div>

            <div className="audio-controls">
              <button
                className="primary"
                disabled={audioBusy}
                onClick={() =>
                  void playKanmaniAudio(activeReport.spokenText, sim.kanmaniLang, sim.kanmaniVoice)
                }
              >
                <Volume2 size={15} /> {audioBusy ? 'Synthesizing…' : 'Play Voice'}
              </button>
              <button
                className="quiet"
                aria-pressed={autoSpeak}
                onClick={() => setAutoSpeak((v) => !v)}
              >
                {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}{' '}
                {autoSpeak ? 'Auto ON' : 'Auto OFF'}
              </button>
            </div>

            {audioUrl && (
              <audio ref={audioElRef} className="audio-el" controls src={audioUrl} />
            )}
            <small className="voice-note">{voiceEngineStatus}</small>

            <div className="kanmani-transcript" aria-live="polite">
              {activeReport.displayText}
            </div>

            <div className="action-json">
              <small>KANMANI JSON STATE OUTPUT</small>
              <code>{JSON.stringify(activeReport.actionBlock)}</code>
            </div>
          </section>
        </aside>
      </div>

      {/* ── CLASSICAL VS. QUANTUM SIDE-BY-SIDE COMPARISON PANEL ── */}
      <section className="cc-card pad compare-section">
        <div className="compare-head">
          <div>
            <span className="eyebrow">DUAL-PIPELINE DIAGNOSTICS</span>
            <h2>
              Classical CNN vs. Quantum VQC <em>Comparison</em>
            </h2>
          </div>
          {agreementStatus ? (
            <div className={`agreement-pill agreement-${agreementStatus}`} role="status">
              {agreementStatus === 'agree' ? <Check size={14} /> : <AlertTriangle size={14} />}
              {agreementStatus === 'agree'
                ? 'Consensus: Classical & Quantum AGREE'
                : agreementStatus === 'discrepancy'
                  ? 'DISCREPANCY: Operator Review Advised'
                  : 'UNCERTAIN: Treatment Withheld'}
            </div>
          ) : (
            <span className="muted-tag">
              Held-out PlantVillage benchmark loaded (n ={' '}
              {benchmark?.dataset.totals.test ?? 84} unseen test images)
            </span>
          )}
        </div>

        <div className="compare-grid">
          {/* Classical Card */}
          <article className="model-card">
            <div className="model-card-head">
              <span className="model-icon classical">
                <Cpu size={18} />
              </span>
              <div>
                <h3>Classical CNN Pipeline</h3>
                <small>Frozen ResNet18 (512-d) + Train-Fitted Logistic Regression</small>
              </div>
            </div>

            <div className="model-live-result">
              <div>
                <small>PREDICTED CLASS</small>
                <strong>{classicalView ? classicalView.clsEn : 'Awaiting leaf observation'}</strong>
                {classicalView && <span className="kn-sub">{classicalView.clsKn}</span>}
              </div>
              <div className="kpi-pair">
                <div>
                  <small>SCORE (UNCALIBRATED)</small>
                  <strong>
                    {classicalView ? `${(classicalView.confidence * 100).toFixed(1)}%` : '—'}
                  </strong>
                </div>
                <div>
                  <small>LATENCY</small>
                  <strong>
                    {classicalView?.latencyMs != null ? `${classicalView.latencyMs.toFixed(1)} ms` : '—'}
                  </strong>
                </div>
              </div>
            </div>

            {benchmark && (
              <div className="bench-strip">
                <span>
                  Held-out Acc:{' '}
                  <strong>{(benchmark.models.classicalFullCnn.test.accuracy * 100).toFixed(1)}%</strong>
                </span>
                <span>
                  Macro F1: <strong>{benchmark.models.classicalFullCnn.test.macroF1.toFixed(3)}</strong>
                </span>
                <span>
                  Mean CPU: <strong>{benchmark.models.classicalFullCnn.inferenceLatency.meanMs} ms</strong>
                </span>
              </div>
            )}
          </article>

          {/* Quantum Card */}
          <article className="model-card">
            <div className="model-card-head">
              <span className="model-icon quantum">
                <Atom size={18} />
              </span>
              <div>
                <h3>Quantum / Hybrid VQC Pipeline</h3>
                <small>
                  ResNet18 → PCA(4) → 4-Qubit PennyLane VQC ({benchmark?.quantumCircuitSpecs.nLayers ?? 3}{' '}
                  layers · depth {benchmark?.quantumCircuitSpecs.circuitDepth ?? 19})
                </small>
              </div>
            </div>

            <div className="model-live-result">
              <div>
                <small>PREDICTED CLASS</small>
                <strong>{quantumView ? quantumView.clsEn : 'Awaiting leaf observation'}</strong>
                {quantumView && <span className="kn-sub">{quantumView.clsKn}</span>}
              </div>
              <div className="kpi-pair">
                <div>
                  <small>SCORE (UNCALIBRATED)</small>
                  <strong>
                    {quantumView ? `${(quantumView.confidence * 100).toFixed(1)}%` : '—'}
                  </strong>
                </div>
                <div>
                  <small>LATENCY</small>
                  <strong>
                    {quantumView?.latencyMs != null ? `${quantumView.latencyMs.toFixed(1)} ms` : '—'}
                  </strong>
                </div>
              </div>
            </div>

            {benchmark && (
              <div className="bench-strip">
                <span>
                  Held-out Acc:{' '}
                  <strong>{(benchmark.models.quantumVqc4Qubit.test.accuracy * 100).toFixed(1)}%</strong>
                </span>
                <span>
                  Macro F1: <strong>{benchmark.models.quantumVqc4Qubit.test.macroF1.toFixed(3)}</strong>
                </span>
                <span>
                  PCA-4 LR ref:{' '}
                  <strong>{(benchmark.models.classicalPca4Logistic.test.accuracy * 100).toFixed(1)}%</strong>
                </span>
              </div>
            )}
          </article>
        </div>

        {uncertaintyReason && <p className="warn-note">{uncertaintyReason}</p>}

        {bridgeState?.inspectionResults && bridgeState.inspectionResults.length > 0 && (
          <div className="inspection-table">
            <small className="eyebrow">LIVE GAZEBO 3-PLANT INSPECTION LOG</small>
            {bridgeState.inspectionResults.map((rec) => (
              <div key={rec.plantId} className="insp-row">
                <strong>{rec.plantId}</strong>
                <span>Sample {rec.sampleId}</span>
                <span>
                  Classical: <strong>{rec.pairedDatasetPrediction.classical.displayNameEn}</strong> (
                  {(rec.pairedDatasetPrediction.classical.confidence * 100).toFixed(1)}%)
                </span>
                <span>
                  Quantum: <strong>{rec.pairedDatasetPrediction.quantum.displayNameEn}</strong> (
                  {(rec.pairedDatasetPrediction.quantum.confidence * 100).toFixed(1)}%)
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="disclosure">
          {benchmark?.honestConclusion ||
            'PennyLane default.qubit executes on classical hardware over PCA(4)-compressed ResNet18 features; no quantum advantage is claimed. Stage 4 formulations are SIMULATED inert units only.'}
        </p>
      </section>

      {/* ── BOTTOM MISSION EVENT LOG ── */}
      <section className="cc-bottom-grid">
        <div className="cc-card pad">
          <div className="section-heading">
            <h2>Mission Event Log</h2>
            <span>{activeEvents.length} events</span>
          </div>
          <div className="event-list" aria-live="polite">
            {activeEvents.length ? (
              activeEvents
                .slice(-8)
                .reverse()
                .map((ev, i) => (
                  <div className="event" key={`${ev.time}-${i}`}>
                    <time>{ev.time}</time>
                    <ChevronRight size={13} />
                    <span>{ev.message}</span>
                  </div>
                ))
            ) : (
              <p className="empty">
                Rover is parked at Base Camp. Select a held-out PlantVillage sample or launch a
                Gazebo mission to begin.
              </p>
            )}
          </div>
        </div>

        <div className="cc-card pad">
          <div className="section-heading">
            <h2>Telemetry &amp; Provenance</h2>
            <span>{gazeboLive ? 'GAZEBO PHYSICS' : 'SIMULATED'}</span>
          </div>
          <div className="prov-list">
            <div>
              <small>ACTIVE TELEMETRY SOURCE</small>
              <strong>
                {gazeboLive
                  ? 'Gazebo Harmonic (:8765) -> FastAPI (/ws/kanmani)'
                  : wsConnected
                    ? 'Browser 3D Sim <-> FastAPI (/ws/kanmani)'
                    : 'Local Browser Fallback (Offline Fixture)'}
              </strong>
            </div>
            <div>
              <small>ROVER DUAL ARMS</small>
              <strong>{gazeboLive ? bridgeState?.rover.arms || 'Stowed' : 'Simulated logical actuator'}</strong>
            </div>
            <div>
              <small>FORMULA PROVENANCE</small>
              <strong>
                {sim.diagnosis?.formulaCode ?? 'SIM-A'} · Fictional inert virtual carrier + marker
                (no real chemicals)
              </strong>
            </div>
            <div>
              <small>DATASET INTEGRITY</small>
              <strong>
                PlantVillage Tomato 4-class · 64-bit dHash deduped · Test labels isolated from
                inference
              </strong>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <span>Kanmani (ಕಣ್ಮಣಿ) · AgroSense AI — Shreyas Simulation, AI &amp; QML Workspace</span>
        <span>
          Backend: {DEFAULT_INFERENCE_URL} · Synthetic/Simulated readings clearly marked · No real
          chemical prescriptions
        </span>
      </footer>
    </main>
  );
}
