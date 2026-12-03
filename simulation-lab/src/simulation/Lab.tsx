'use client';
import { Component, useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Download,
  Leaf,
  FlaskConical,
  ArrowUpRight,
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
} from 'lucide-react';
import Scene from './Scene';
import { Simulation, models, labels, phases } from './engine';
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

class ViewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="loading">
        3D rendering is unavailable. Enable WebGL in your browser. Mission controls, Kanmani voice
        commander, and model comparison remain available.
      </div>
    ) : (
      this.props.children
    );
  }
}

const fmtTime = (t: number) =>
  `${Math.floor(t / 60).toString().padStart(2, '0')}:${Math.floor(t % 60).toString().padStart(2, '0')}`;

export default function Lab() {
  const ref = useRef<Simulation | null>(null);
  if (!ref.current) {
    const instance = new Simulation();
    instance.requireConfirmation = true;
    ref.current = instance;
  }
  const sim = ref.current;

  const [, update] = useState(0);
  const [tab, setTab] = useState<'mission' | 'kanmani' | 'models'>('mission');
  const [rate, setRate] = useState(1);
  const [error, setError] = useState('');
  const [health, setHealth] = useState<InferenceHealth | null>(null);
  const [samples, setSamples] = useState<PublicSample[]>([]);
  const [chosenSample, setChosenSample] = useState<string>('');
  const [inferBusy, setInferBusy] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [voiceNote, setVoiceNote] = useState('Text fallback ready (click Speak or enable Auto-voice)');
  const lastSpokenStage = useRef<string>('');
  const repaint = useCallback(() => update((n) => n + 1), []);

  const refreshInference = useCallback(async () => {
    const h = await checkInferenceHealth();
    setHealth(h);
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
    void refreshInference();
  }, [refreshInference]);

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
      }
    }, 16);
    return () => clearInterval(id);
  }, [rate, sim, repaint]);

  const kanmaniReport = sim.getKanmaniReport();

  useEffect(() => {
    const key = `${sim.phase}:${sim.diagnosis?.predictedClass ?? ''}:${sim.confirmationGranted}`;
    if (autoSpeak && sim.phase !== 'idle' && lastSpokenStage.current !== key) {
      lastSpokenStage.current = key;
      const status = speakKanmaniReport(kanmaniReport);
      setVoiceNote(status.voiceUsed);
    }
  }, [autoSpeak, kanmaniReport, sim.phase, sim.diagnosis?.predictedClass, sim.confirmationGranted]);

  const handleSpeakNow = () => {
    const status = speakKanmaniReport(kanmaniReport);
    setVoiceNote(status.voiceUsed);
  };

  const handleRunLiveSample = async () => {
    if (!chosenSample) return;
    setError('');
    setInferBusy(true);
    try {
      const pred = await predictSampleById(chosenSample, sim.target, sim.kanmaniLang, sim.kanmaniVoice);
      sim.queueLivePrediction(pred);
      if (!sim.active) {
        sim.start();
      }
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
    try {
      const pred = await predictUploadedImage(file, sim.target, sim.kanmaniLang, sim.kanmaniVoice);
      sim.queueLivePrediction(pred);
      if (!sim.active) {
        sim.start();
      }
      repaint();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Uploaded leaf inference failed.');
    } finally {
      setInferBusy(false);
    }
  };

  const exportRun = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            schemaVersion: '1.0',
            provenance:
              sim.diagnosis?.source === 'live-plantvillage'
                ? 'Live PlantVillage ResNet18 + 4-qubit PennyLane VQC inference with SIMULATED rover & inert formulation'
                : 'Synthetic browser fixture mode; no real chemicals',
            modelVersion: health?.classicalModelVersion ?? models.version,
            target: sim.target,
            phase: sim.phase,
            moistureIndexSimulated: sim.observedMoisture,
            observation: sim.observation,
            diagnosis: sim.diagnosis,
            kanmaniReport,
            formula: `${sim.diagnosis?.formulaCode ?? 'SIM-A'}: SIMULATED inert virtual carrier + marker units; no real chemical`,
            events: sim.events,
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
    a.download = 'agrosense-kanmani-mission.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const liveOnline = health?.status === 'ok';

  return (
    <main>
      <header>
        <a className="brand" href="/" aria-label="AgroSense home">
          <span>
            <Leaf size={23} />
          </span>
          agrosense<span className="brand-sub"> / simulation lab · Kanmani (ಕಣ್ಮಣಿ)</span>
        </a>
        <div className="header-right">
          <span className={liveOnline ? 'local-dot' : 'offline-dot'} />
          {liveOnline ? `Live FastAPI (${health.modelMode})` : 'Fixture mode (FastAPI offline)'}
          <button
            className="quiet small-btn"
            onClick={() => void refreshInference()}
            title={`Check ${DEFAULT_INFERENCE_URL}/health`}
          >
            <RefreshCw size={12} /> Sync
          </button>
          <span className="pill">SIMULATED ROVER</span>
        </div>
      </header>

      <section className="title-row">
        <div>
          <h1>From field scan to verified care.</h1>
          <p>
            Kanmani (ಕಣ್ಮಣಿ) closed-loop 5-stage rover with Classical CNN vs. 4-qubit Quantum VQC
            comparison.
          </p>
        </div>
        <div className="title-actions">
          <button className="quiet" onClick={handleSpeakNow}>
            <Volume2 size={15} /> Speak ({sim.kanmaniLang.toUpperCase()})
          </button>
          <button className="quiet" onClick={exportRun}>
            <Download size={15} /> Export run
          </button>
        </div>
      </section>

      <div className="workspace">
        <section className="field-panel">
          <div className="field-top">
            <div>
              <span className="live-dot" /> FIELD A{' '}
              <span className="muted">
                / Tomato · 24 plants · {liveOnline ? 'PlantVillage Live Inference' : 'Synthetic Fixture'}
              </span>
            </div>
            <span>3D simulation · Stage: {sim.kanmaniStage()}</span>
          </div>

          <div className="viewport">
            <ViewBoundary>
              <Scene
                sim={sim}
                onSelect={(id) => {
                  sim.select(id);
                  repaint();
                }}
              />
            </ViewBoundary>
            <div className="map-caption">
              <span className="map-key" /> Selected plant <span className="route-key" /> Planned
              route
            </div>
            <div className="map-help">Drag to orbit · Scroll to zoom · Click a plant</div>
          </div>

          {sim.phase === 'awaiting_confirmation' && (
            <div className="confirm-banner" role="alert">
              <div>
                <strong>
                  <ShieldCheck size={16} /> Stage 3/4 Operator Confirmation Required
                </strong>
                <p>
                  Docked at Base Camp. Assessment:{' '}
                  <strong>{labelForClass(sim.diagnosis?.predictedClass, 'en')}</strong> (
                  {labelForClass(sim.diagnosis?.predictedClass, 'kn')}). Confirm before preparing
                  SIMULATED inert mix {sim.diagnosis?.formulaCode ?? 'SIM-A'}?
                </p>
              </div>
              <div className="confirm-actions">
                <button
                  className="primary"
                  onClick={() => {
                    sim.confirmTreatment();
                    repaint();
                  }}
                >
                  Confirm simulated treatment
                </button>
                <button
                  className="quiet"
                  onClick={() => {
                    sim.withholdTreatment();
                    repaint();
                  }}
                >
                  Withhold
                </button>
              </div>
            </div>
          )}

          <div className="rover-strip">
            <div className="rover-id">
              <Tractor size={26} />
              <div>
                <strong>AS–01</strong>
                <span>Four-wheel research rover</span>
              </div>
            </div>
            <div>
              <small>MISSION TIME</small>
              <strong>{fmtTime(sim.time)}</strong>
            </div>
            <div>
              <small>DISTANCE</small>
              <strong>
                {sim.distance.toFixed(1)} <em>m</em>
              </strong>
            </div>
            <div>
              <small>MOISTURE (SIM)</small>
              <strong>
                {sim.observedMoisture !== null ? sim.observedMoisture.toFixed(2) : '—'}
              </strong>
            </div>
            <div>
              <small>STATUS</small>
              <strong className="status">{sim.paused ? 'Paused' : labels[sim.phase]}</strong>
            </div>
          </div>

          <div className="controls">
            <button
              className="primary"
              disabled={sim.active}
              onClick={() => {
                sim.queueLivePrediction(null);
                sim.start();
                repaint();
              }}
            >
              <Play size={16} /> {sim.phase === 'idle' ? 'Start fixture mission' : 'Run again'}
            </button>
            <button
              className="quiet"
              disabled={!sim.active || sim.phase === 'awaiting_confirmation'}
              onClick={() => {
                sim.paused = !sim.paused;
                repaint();
              }}
            >
              {sim.paused ? <Play size={16} /> : <Pause size={16} />}{' '}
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
              aria-label="Reset simulation"
              title="Reset simulation"
              className="icon-button"
              onClick={() => {
                sim.reset();
                setError('');
                repaint();
              }}
            >
              <RotateCcw size={17} />
            </button>
          </div>
        </section>

        <aside>
          <nav aria-label="Inspector tabs">
            <button
              aria-pressed={tab === 'mission'}
              className={tab === 'mission' ? 'active' : ''}
              onClick={() => setTab('mission')}
            >
              Mission
            </button>
            <button
              aria-pressed={tab === 'kanmani'}
              className={tab === 'kanmani' ? 'active' : ''}
              onClick={() => setTab('kanmani')}
            >
              Kanmani
            </button>
            <button
              aria-pressed={tab === 'models'}
              className={tab === 'models' ? 'active' : ''}
              onClick={() => setTab('models')}
            >
              AI / QML
            </button>
          </nav>

          {tab === 'mission' && (
            <div className="inspector">
              <div className="section-heading">
                <h2>Mission setup</h2>
                <span className="tag">{liveOnline ? 'LIVE ML' : 'FIXTURE'}</span>
              </div>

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
                    <option value={p.id} key={p.id}>
                      {p.id} · Row {Math.floor((Number(p.id.slice(2)) - 1) / 6) + 1}
                      {p.treated ? ' · Treated' : ''}
                    </option>
                  ))}
                </select>
              </label>

              {liveOnline && samples.length > 0 && (
                <div className="live-box">
                  <label className="field-label">
                    Real PlantVillage held-out test sample (unlabeled)
                    <select
                      value={chosenSample}
                      disabled={sim.active || inferBusy}
                      onChange={(e) => setChosenSample(e.target.value)}
                    >
                      {samples.slice(0, 30).map((s) => (
                        <option key={s.sampleId} value={s.sampleId}>
                          {s.sampleId} · {s.cropSpecies} ({s.width}×{s.height})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="live-actions">
                    <button
                      className="primary"
                      disabled={sim.active || inferBusy || !chosenSample}
                      onClick={() => void handleRunLiveSample()}
                    >
                      {inferBusy ? 'Inferring…' : 'Run live PlantVillage mission'}
                    </button>
                    <label className="quiet upload-label">
                      <Upload size={14} /> Upload leaf
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={sim.active || inferBusy}
                        onChange={(e) => void handleUploadLeaf(e)}
                        hidden
                      />
                    </label>
                  </div>
                </div>
              )}

              {!liveOnline && (
                <label className="field-label">
                  Offline fixture decision model
                  <select
                    disabled={sim.active}
                    value={sim.selectedModel}
                    onChange={(e) => {
                      sim.selectedModel = e.target.value as 'classical' | 'quantum';
                      repaint();
                    }}
                  >
                    <option value="classical">Classical · logistic regression (synthetic)</option>
                    <option value="quantum">Quantum · 4-qubit simulator (synthetic)</option>
                  </select>
                </label>
              )}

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
                Require explicit operator confirmation at Base Camp
              </label>

              <h2 className="journey-title">5-Stage Mission Loop</h2>
              <ol className="journey">
                {phases.map((p, i) => {
                  const current = phases.indexOf(sim.phase);
                  return (
                    <li
                      key={p}
                      className={sim.phase === p ? 'current' : current > i ? 'done' : ''}
                    >
                      <span className="step">{current > i ? <Check size={12} /> : i + 1}</span>
                      <span>{labels[p]}</span>
                      {sim.phase === p && <Activity size={14} />}
                    </li>
                  );
                })}
              </ol>

              <div className="formula">
                <div>
                  <FlaskConical size={18} />
                  <strong>Camp formulation (SIMULATED)</strong>
                  <span>{sim.diagnosis?.formulaCode ?? 'SIM-A'}</span>
                </div>
                <p>Fictional inert virtual carrier + marker units. No real chemicals.</p>
                <div className="progress">
                  <div style={{ width: `${sim.batch}%` }} />
                </div>
                <small>
                  {sim.batch.toFixed(0)}% prepared · {sim.dose.toFixed(0)}% dispensed
                </small>
              </div>
            </div>
          )}

          {tab === 'kanmani' && (
            <div className="inspector kanmani-panel">
              <div className="section-heading">
                <h2>Kanmani (ಕಣ್ಮಣಿ)</h2>
                <span className="tag">{kanmaniReport.persona}</span>
              </div>

              <div className="kanmani-controls">
                <label className="field-label">
                  Language
                  <select
                    value={sim.kanmaniLang}
                    onChange={(e) => {
                      sim.kanmaniLang = e.target.value as KanmaniLang;
                      repaint();
                    }}
                  >
                    <option value="en">English (en)</option>
                    <option value="kn">ಕನ್ನಡ (kn)</option>
                    <option value="both">Bilingual (en + kn)</option>
                  </select>
                </label>

                <label className="field-label">
                  Voice persona
                  <select
                    value={sim.kanmaniVoice}
                    onChange={(e) => {
                      sim.kanmaniVoice = e.target.value as KanmaniVoice;
                      repaint();
                    }}
                  >
                    <option value="FEMALE">[VOICE: FEMALE] Kanmani</option>
                    <option value="MALE">[VOICE: MALE] Field Operator</option>
                  </select>
                </label>
              </div>

              <div className="voice-row">
                <button className="primary" onClick={handleSpeakNow}>
                  <Volume2 size={15} /> Speak report
                </button>
                <button
                  className="quiet"
                  onClick={() => setAutoSpeak((v) => !v)}
                  aria-pressed={autoSpeak}
                >
                  {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}{' '}
                  {autoSpeak ? 'Auto-voice ON' : 'Auto-voice OFF'}
                </button>
              </div>
              <small className="voice-note">TTS: {voiceNote}</small>

              <div className="kanmani-transcript" aria-live="polite">
                {kanmaniReport.displayText}
              </div>

              <div className="action-json">
                <small>STRUCTURED ACTION OUTPUT</small>
                <code>{JSON.stringify(kanmaniReport.actionBlock)}</code>
              </div>
              <p className="disclosure">
                Strict grounding active: missing telemetry outputs [AWAITING_TELEMETRY]. Spoken
                output strips markdown for clean Kannada/English TTS.
              </p>
            </div>
          )}

          {tab === 'models' && (
            <div className="inspector model-panel">
              <h2>
                Same leaf image.
                <br />
                Classical vs. Quantum.
              </h2>
              <p className="model-intro">
                {sim.diagnosis?.source === 'live-plantvillage'
                  ? 'Live PlantVillage Tomato evaluation via FastAPI: frozen ResNet18 (512-d) vs. PCA(4) 4-qubit PennyLane VQC.'
                  : 'Offline synthetic fixture active. Start services/inference on :8000 for live PlantVillage ResNet18 vs. PennyLane VQC inference.'}
              </p>

              {sim.diagnosis && (
                <div
                  className={`agreement-pill agreement-${sim.diagnosis.agreement}`}
                  role="status"
                >
                  {sim.diagnosis.agreement === 'agree' ? (
                    <Check size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  <span>
                    {sim.diagnosis.agreement === 'agree'
                      ? 'Classical & Quantum AGREE'
                      : sim.diagnosis.agreement === 'discrepancy'
                        ? 'Model DISCREPANCY — review advised'
                        : 'UNCERTAIN — treatment withheld'}
                  </span>
                </div>
              )}

              <section className="model">
                <div className="section-heading">
                  <h3>Classical model</h3>
                  <ArrowUpRight size={16} />
                </div>
                <p>
                  {sim.diagnosis?.source === 'live-plantvillage'
                    ? 'Frozen ResNet18 (512-d) + LogisticRegression'
                    : 'Synthetic Logistic Regression · 5 parameters'}
                </p>
                <div className="prediction">
                  Class{' '}
                  <strong>
                    {sim.diagnosis
                      ? labelForClass(sim.diagnosis.classicalClass, 'en')
                      : 'Awaiting sample'}
                  </strong>
                </div>
                <div className="prediction">
                  Uncalibrated score / latency{' '}
                  <strong>
                    {sim.diagnosis
                      ? `${(sim.diagnosis.classicalScore * 100).toFixed(1)}% · ${sim.diagnosis.classicalLatencyMs?.toFixed(1) ?? '—'} ms`
                      : '—'}
                  </strong>
                </div>
              </section>

              <section className="model">
                <div className="section-heading">
                  <h3>Quantum model</h3>
                  <ArrowUpRight size={16} />
                </div>
                <p>
                  {sim.diagnosis?.source === 'live-plantvillage'
                    ? 'ResNet18 -> PCA(4) -> 4-qubit PennyLane VQC (statevector)'
                    : 'Synthetic 4 qubits · 2 layers · statevector simulator'}
                </p>
                <div className="prediction">
                  Class{' '}
                  <strong>
                    {sim.diagnosis
                      ? labelForClass(sim.diagnosis.quantumClass, 'en')
                      : 'Awaiting sample'}
                  </strong>
                </div>
                <div className="prediction">
                  Uncalibrated score / latency{' '}
                  <strong>
                    {sim.diagnosis
                      ? `${(sim.diagnosis.quantumScore * 100).toFixed(1)}% · ${sim.diagnosis.quantumLatencyMs?.toFixed(1) ?? '—'} ms`
                      : '—'}
                  </strong>
                </div>
              </section>

              {sim.diagnosis?.uncertaintyReason && (
                <p className="error">{sim.diagnosis.uncertaintyReason}</p>
              )}

              <p className="disclosure">
                Scores are uncalibrated probabilities. Quantum simulation runs on classical
                hardware (PennyLane default.qubit) and does not establish quantum advantage.
              </p>
            </div>
          )}
        </aside>
      </div>

      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}

      <section className="bottom-grid">
        <div className="event-panel">
          <div className="section-heading">
            <h2>Mission log</h2>
            <span>{sim.events.length} events</span>
          </div>
          <div className="event-list" aria-live="polite">
            {sim.events.length ? (
              sim.events
                .slice(-6)
                .reverse()
                .map((event, i) => (
                  <div className="event" key={`${event.time}-${i}`}>
                    <time>{fmtTime(event.time)}</time>
                    <ChevronRight size={13} />
                    <span>{event.message}</span>
                  </div>
                ))
            ) : (
              <p className="empty">
                Rover is parked at Base Camp. Select a plant or PlantVillage test sample to start.
              </p>
            )}
          </div>
        </div>

        <div className="evidence">
          <div className="section-heading">
            <h2>Telemetry & observations</h2>
            <span>{sim.diagnosis?.source === 'live-plantvillage' ? 'PLANTVILLAGE' : 'SYNTHETIC'}</span>
          </div>
          {models.features.map((f, i) => (
            <div className="feature" key={f}>
              <span>{['Spot coverage', 'Yellowing', 'Texture damage', 'Greenness'][i]}</span>
              <div className="feature-track">
                <div style={{ width: `${(sim.observation?.[i] ?? 0) * 100}%` }} />
              </div>
              <strong>{sim.observation ? sim.observation[i].toFixed(2) : '—'}</strong>
            </div>
          ))}
          <div className="feature">
            <span>Moisture (SIM)</span>
            <div className="feature-track">
              <div style={{ width: `${(sim.observedMoisture ?? 0) * 100}%` }} />
            </div>
            <strong>{sim.observedMoisture !== null ? sim.observedMoisture.toFixed(2) : '—'}</strong>
          </div>
        </div>
      </section>

      <footer>
        <span>AgroSense / Shreyas — Kanmani (ಕಣ್ಮಣಿ) Simulation & AI/QML Lab</span>
        <span>
          {liveOnline
            ? `Connected to ${DEFAULT_INFERENCE_URL} · PlantVillage ResNet18 + PennyLane VQC`
            : 'Offline synthetic fixture mode · Start services/inference for live PlantVillage ML'}
        </span>
      </footer>
    </main>
  );
}
