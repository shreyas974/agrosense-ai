import React from 'react';
import {
  Activity,
  Atom,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { EvidenceComparisonPanel } from '../components/quantum/EvidenceComparisonPanel';
import { FarmerConversationPanel } from '../components/quantum/FarmerConversationPanel';
import { FieldViewport3D } from '../components/quantum/FieldViewport3D';
import { MissionTimelinePanel } from '../components/quantum/MissionTimelinePanel';
import { RoverStatusPanel } from '../components/quantum/RoverStatusPanel';
import { SelectedPlantInspector } from '../components/quantum/SelectedPlantInspector';
import { SYSTEM_STATE_METADATA, SystemStateMode } from '../fixtures/fixtures';
import { useQuantumDefenseController } from '../hooks/useQuantumDefenseController';

const ALL_SYSTEM_STATES: SystemStateMode[] = [
  'ACTIVE',
  'LOADING',
  'EMPTY',
  'DENIED',
  'DISCONNECTED',
  'MODEL_UNAVAILABLE',
];

export const QuantumDefensePage: React.FC = () => {
  const ctrl = useQuantumDefenseController();

  const bannerCls =
    ctrl.systemMeta.badgeColor === 'red'
      ? 'border-red-400/60 bg-red-950/60 text-red-100'
      : ctrl.systemMeta.badgeColor === 'amber'
      ? 'border-amber-400/60 bg-amber-950/50 text-amber-100'
      : ctrl.systemMeta.badgeColor === 'cyan'
      ? 'border-cyan-400/60 bg-cyan-950/50 text-cyan-100'
      : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-100';

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#060b09] text-slate-100">
      <div className="mx-auto max-w-[1640px] space-y-4 p-4 sm:p-6">
        {/* TOP BAR: TITLE + STATE PREVIEW SWITCHER + REDUCED MOTION TOGGLE */}
        <header className="flex flex-col gap-4 rounded-2xl border border-emerald-500/25 bg-[#0A1310] p-4 shadow-xl lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
              <Atom className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  Autonomous Agri-Tech &amp; Quantum-AI Crop Defense
                </h1>
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                  SIMULATED · Fixtures-First Mode
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                Closed-loop rover detection, Base Camp bio-synthesis, Classical CNN vs. Quantum VQC
                evidence, and multimodal transcript control.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* State Preview Switcher */}
            <div
              role="group"
              aria-label="System State Preview Switcher"
              className="flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-[#060b09] p-1"
            >
              {ALL_SYSTEM_STATES.map((mode) => {
                const active = ctrl.systemState === mode;
                const meta = SYSTEM_STATE_METADATA[mode];
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => ctrl.handleSelectSystemState(mode)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      active
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {/* Reduced Motion Toggle */}
            <button
              type="button"
              aria-pressed={ctrl.reducedMotion}
              onClick={ctrl.toggleManualReducedMotion}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                ctrl.reducedMotion
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Reduced Motion: {ctrl.reducedMotion ? 'ON' : 'OFF'}
            </button>
          </div>
        </header>

        {/* SYSTEM STATE STATUS / RECOVERY BANNER */}
        <div
          role="status"
          aria-live="polite"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${bannerCls}`}
        >
          <div className="flex items-start gap-2.5">
            {ctrl.systemState === 'DISCONNECTED' ? (
              <WifiOff className="h-4 w-4 shrink-0 text-red-300 mt-0.5" />
            ) : ctrl.systemState === 'DENIED' || ctrl.systemState === 'MODEL_UNAVAILABLE' ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
            ) : (
              <Activity className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
            )}
            <div>
              <div className="font-extrabold text-sm">{ctrl.systemMeta.bannerTitle}</div>
              <div className="mt-0.5 text-slate-200">{ctrl.systemMeta.bannerMessage}</div>
            </div>
          </div>

          {ctrl.systemState === 'DISCONNECTED' && (
            <button
              type="button"
              onClick={ctrl.reconnectTelemetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reconnect Telemetry
            </button>
          )}
        </div>

        {/* 6 INTERCONNECTED DASHBOARD MODULES */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left / Center Primary Column (Viewport + Evidence Panel) */}
          <div className="space-y-4 lg:col-span-7">
            <FieldViewport3D
              systemState={ctrl.systemState}
              plants={ctrl.plants}
              selectedPlantId={ctrl.selectedPlantId}
              onSelectPlant={ctrl.setSelectedPlantId}
              rover={ctrl.rover}
              isPaused={ctrl.isPaused}
              onTogglePause={ctrl.togglePause}
              onAdvanceStep={ctrl.advanceFsmStep}
              onReset={ctrl.resetSimulation}
              onLoadSampleMission={ctrl.loadSampleMission}
              reducedMotion={ctrl.reducedMotion}
            />

            <EvidenceComparisonPanel
              evidence={ctrl.evidenceData}
              activeTab={ctrl.evidenceTab}
              onChangeTab={ctrl.setEvidenceTab}
              systemState={ctrl.systemState}
              reducedMotion={ctrl.reducedMotion}
            />
          </div>

          {/* Right Operational & Multimodal Column */}
          <div className="space-y-4 lg:col-span-5">
            <RoverStatusPanel
              rover={ctrl.rover}
              systemState={ctrl.systemState}
              isPaused={ctrl.isPaused}
            />

            <SelectedPlantInspector
              plant={ctrl.selectedPlant}
              systemState={ctrl.systemState}
            />

            <MissionTimelinePanel
              events={ctrl.timeline}
              systemState={ctrl.systemState}
            />

            <FarmerConversationPanel
              messages={ctrl.conversation}
              systemState={ctrl.systemState}
              voiceOutputEnabled={ctrl.voiceOutputEnabled}
              onToggleVoiceOutput={() => ctrl.setVoiceOutputEnabled((v) => !v)}
              onSendCommand={ctrl.sendFarmerCommand}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
