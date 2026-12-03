import React from 'react';
import { BatteryCharging, Cpu, FlaskConical, Navigation, ShieldAlert } from 'lucide-react';
import {
  FSM_PHASE_LABELS,
  RoverTelemetry,
  SystemStateMode,
} from '../../fixtures/fixtures';

interface RoverStatusPanelProps {
  rover: RoverTelemetry;
  systemState: SystemStateMode;
  isPaused: boolean;
}

export const RoverStatusPanel: React.FC<RoverStatusPanelProps> = ({
  rover,
  systemState,
  isPaused,
}) => {
  const phaseBadgeCls =
    rover.fsmPhase === 'DISEASE_DETECTED'
      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
      : rover.fsmPhase === 'TREATING_PLANT' || rover.fsmPhase === 'SYNTHESIZING_MEDICINE'
      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200';

  if (systemState === 'LOADING') {
    return (
      <section aria-label="Rover Status" className="rounded-2xl border border-white/15 bg-[#0A1310] p-4 space-y-3">
        <div className="h-5 w-40 animate-pulse rounded bg-slate-800" />
        <div className="h-20 animate-pulse rounded-xl bg-slate-900" />
      </section>
    );
  }

  return (
    <section
      aria-label="Rover Status Panel"
      className="rounded-2xl border border-emerald-500/25 bg-[#0A1310] p-4 text-slate-100 shadow-xl space-y-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            SIMULATED Telemetry · {rover.unitId}
          </span>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${phaseBadgeCls}`}>
              {FSM_PHASE_LABELS[rover.fsmPhase]}
            </span>
            {isPaused && (
              <span className="rounded-full border border-amber-400 bg-amber-400/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
                PAUSED
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Live Coordinates, Battery & Medicine Tank */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-300">
            <Navigation className="h-3.5 w-3.5 text-cyan-300" />
            <span>Grid / GPS</span>
          </div>
          <div className="mt-1 text-xs font-extrabold tabular-nums text-white">
            ({rover.coordinates.x}, {rover.coordinates.z})
          </div>
          <div className="text-[10px] text-slate-300 tabular-nums">
            {rover.coordinates.lat.toFixed(4)}, {rover.coordinates.lng.toFixed(4)}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-300">
            <BatteryCharging className="h-3.5 w-3.5 text-emerald-300" />
            <span>Battery</span>
          </div>
          <div className="mt-1 text-lg font-extrabold tabular-nums text-emerald-300">
            {rover.batteryPct}%
          </div>
          <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-400" style={{ width: `${rover.batteryPct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-300">
            <FlaskConical className="h-3.5 w-3.5 text-cyan-300" />
            <span>Bio-Tank</span>
          </div>
          <div className="mt-1 text-lg font-extrabold tabular-nums text-cyan-300">
            {rover.medicineTankPct}%
          </div>
          <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-cyan-400" style={{ width: `${rover.medicineTankPct}%` }} />
          </div>
        </div>
      </div>

      {/* Active Medicine Formula */}
      <div className="rounded-xl border border-cyan-500/30 bg-[#0B1B1D] px-3 py-2 text-xs">
        <span className="text-slate-300">Active Tank Formula: </span>
        <span className="font-bold text-cyan-200">{rover.activeFormula}</span>
      </div>

      {/* Hardware Health Indicators */}
      <div className="grid grid-cols-2 gap-2">
        {rover.hardwareHealth.map((hw) => (
          <div
            key={hw.id}
            className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0E1A16] px-2.5 py-2 text-xs"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {hw.status === 'NOMINAL' ? (
                <Cpu className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
              <span className="truncate font-semibold text-white">{hw.label}</span>
            </div>
            <span
              className={`ml-2 shrink-0 text-[10px] font-extrabold ${
                hw.status === 'NOMINAL'
                  ? 'text-emerald-300'
                  : hw.status === 'DEGRADED'
                  ? 'text-amber-300'
                  : 'text-red-300'
              }`}
            >
              {hw.status}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};
