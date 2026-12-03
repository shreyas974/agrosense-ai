import React, { useState } from 'react';
import { AlertTriangle, Atom, Cpu, Sparkles } from 'lucide-react';
import { EvidenceDataset, SystemStateMode } from '../../fixtures/fixtures';
import { EvidenceModelTab } from '../../hooks/useQuantumDefenseController';

interface EvidenceComparisonPanelProps {
  evidence: EvidenceDataset;
  activeTab: EvidenceModelTab;
  onChangeTab: (tab: EvidenceModelTab) => void;
  systemState: SystemStateMode;
  reducedMotion: boolean;
}

export const EvidenceComparisonPanel: React.FC<EvidenceComparisonPanelProps> = ({
  evidence,
  activeTab,
  onChangeTab,
  systemState,
  reducedMotion,
}) => {
  const qpuOffline = systemState === 'MODEL_UNAVAILABLE';
  const [selectedQubitIdx, setSelectedQubitIdx] = useState<number>(1);
  const activeQubit = evidence.quantum.qubits[selectedQubitIdx] ?? evidence.quantum.qubits[0];

  if (systemState === 'LOADING') {
    return (
      <section aria-label="Evidence Panel" className="rounded-2xl border border-white/15 bg-[#0A1310] p-4 space-y-3">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-800" />
        <div className="h-44 animate-pulse rounded-xl bg-slate-900" />
      </section>
    );
  }

  const metrics = activeTab === 'quantum' ? evidence.quantum : evidence.classical;

  // Project Bloch sphere coordinates (blochX, blochY, blochZ) onto 2D SVG (center 75, 75, r=52)
  const vx = 75 + activeQubit.blochX * 42 + activeQubit.blochY * 14;
  const vy = 75 - activeQubit.blochZ * 42 + activeQubit.blochY * 12;

  return (
    <section
      aria-label="Evidence Panel Classical vs Quantum Comparison"
      className="rounded-2xl border border-emerald-500/25 bg-[#0A1310] p-4 text-slate-100 shadow-xl space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            Diagnostic Evidence · {evidence.plantId}
          </span>
          <h3 className="text-base font-extrabold text-white">
            Classical CNN vs. Quantum VQC
          </h3>
        </div>

        <div
          role="tablist"
          aria-label="Inference Model Comparison"
          className="inline-flex rounded-xl border border-white/15 bg-[#060b09] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quantum'}
            disabled={qpuOffline}
            onClick={() => onChangeTab('quantum')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-40 ${
              activeTab === 'quantum'
                ? 'bg-cyan-400 text-slate-950'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Atom className="h-3.5 w-3.5" />
            Quantum VQC
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'classical'}
            onClick={() => onChangeTab('classical')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              activeTab === 'classical'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Classical CNN
          </button>
        </div>
      </div>

      {/* MODEL_UNAVAILABLE Graceful Degradation Notice */}
      {qpuOffline && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3 py-2.5 text-xs text-amber-100"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
          <div>
            <strong className="font-bold text-amber-200">Quantum QPU Service Offline:</strong>{' '}
            Degraded gracefully to Classical ResNet-34 CNN fallback. Quantum VQC controls will
            re-enable once QPU nodes recover.
          </div>
        </div>
      )}

      {/* Comparative KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-2.5">
          <div className="text-slate-300">Latency</div>
          <div className="mt-1 text-lg font-extrabold tabular-nums text-white">
            {metrics.latencyMs} ms
          </div>
          <div className="text-[10px] text-cyan-300">
            {activeTab === 'quantum' ? 'Experimental VQC · SIMULATED' : 'Baseline CNN · SIMULATED'}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-2.5">
          <div className="text-slate-300">Early-Detect Acc.</div>
          <div className="mt-1 text-lg font-extrabold tabular-nums text-emerald-300">
            {metrics.earlyDetectionAccuracyPct}%
          </div>
          <div className="text-[10px] text-slate-300">Presymptomatic</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-2.5">
          <div className="text-slate-300">Confidence</div>
          <div className="mt-1 text-lg font-extrabold tabular-nums text-cyan-300">
            {metrics.confidencePct}%
          </div>
          <div className="text-[10px] text-slate-300 truncate">{metrics.featureDimensions}</div>
        </div>
      </div>

      {/* Feature Visualization + Leaf Diagnostic Heatmap */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-7 rounded-xl border border-white/10 bg-[#0E1A16] p-3">
          {activeTab === 'quantum' ? (
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {/* Bloch Sphere SVG */}
              <div className="shrink-0">
                <svg
                  width="150"
                  height="150"
                  viewBox="0 0 150 150"
                  role="img"
                  aria-label={`Bloch sphere state vector for ${activeQubit.qubit}`}
                >
                  <circle
                    cx="75"
                    cy="75"
                    r="54"
                    fill="#061214"
                    stroke="#06b6d4"
                    strokeWidth="1.5"
                    strokeOpacity="0.6"
                  />
                  <ellipse
                    cx="75"
                    cy="75"
                    rx="54"
                    ry="16"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    strokeOpacity="0.5"
                  />
                  <line x1="75" y1="16" x2="75" y2="134" stroke="#475569" strokeWidth="1" />
                  <line x1="16" y1="75" x2="134" y2="75" stroke="#475569" strokeWidth="1" />
                  <text x="71" y="13" fill="#cbd5e1" fontSize="9" fontWeight="bold">|0⟩</text>
                  <text x="71" y="146" fill="#cbd5e1" fontSize="9" fontWeight="bold">|1⟩</text>

                  {/* Quantum State Vector */}
                  <line
                    x1="75"
                    y1="75"
                    x2={vx}
                    y2={vy}
                    stroke="#22d3ee"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={vx}
                    cy={vy}
                    r="5"
                    fill="#10b981"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    className={!reducedMotion ? 'animate-pulse' : ''}
                  />
                </svg>
              </div>

              <div className="w-full space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-cyan-300">Qubit State Vectors</span>
                  <span className="text-slate-300 tabular-nums">
                    Entropy: {evidence.quantum.entanglementEntropy}
                  </span>
                </div>
                {evidence.quantum.qubits.map((q, idx) => (
                  <button
                    key={q.qubit}
                    type="button"
                    onClick={() => setSelectedQubitIdx(idx)}
                    className={`w-full rounded-lg border px-2 py-1 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      selectedQubitIdx === idx
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-black/25 text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold">{q.qubit}</span>
                      <span className="font-bold tabular-nums text-cyan-300">
                        {q.excitedProbPct}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-emerald-300">Classical CNN Layer Activations</span>
                <span className="text-slate-300">{evidence.classical.modelName}</span>
              </div>
              {evidence.classical.layers.map((layer) => (
                <div key={layer.layer} className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{layer.layer}</span>
                    <span className="text-slate-300 tabular-nums">
                      {layer.kernel} · {(layer.activationMean * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400"
                      style={{ width: `${layer.activationMean * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 6x6 Leaf Spectral Diagnostic Heatmap */}
        <div className="sm:col-span-5 rounded-xl border border-white/10 bg-[#0E1A16] p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] mb-2">
            <span className="inline-flex items-center gap-1 font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Leaf Lesion Heatmap
            </span>
            <span className="text-slate-300">NIR/Red-Edge</span>
          </div>
          <div
            role="img"
            aria-label="6 by 6 leaf diagnostic stress heatmap showing Alternaria lesion core"
            className="grid grid-cols-6 gap-1"
          >
            {evidence.leafHeatmap.flat().map((val, idx) => {
              const bg =
                val >= 0.8
                  ? 'bg-red-500'
                  : val >= 0.55
                  ? 'bg-amber-400'
                  : val >= 0.3
                  ? 'bg-emerald-400'
                  : 'bg-emerald-900';
              return (
                <div
                  key={idx}
                  title={`Lesion intensity ${(val * 100).toFixed(0)}%`}
                  className={`aspect-square rounded ${bg}`}
                  style={{ opacity: Math.max(0.35, val) }}
                />
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-slate-300">
            <span>Healthy Tissue</span>
            <span className="text-amber-300 font-semibold">Blight Hotspot</span>
          </div>
        </div>
      </div>
    </section>
  );
};
