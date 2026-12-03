import React from 'react';
import { Activity, CheckCircle2, Crosshair, Pill } from 'lucide-react';
import { PlantRecord, SystemStateMode } from '../../fixtures/fixtures';

interface SelectedPlantInspectorProps {
  plant: PlantRecord | undefined;
  systemState: SystemStateMode;
}

export const SelectedPlantInspector: React.FC<SelectedPlantInspectorProps> = ({
  plant,
  systemState,
}) => {
  if (systemState === 'LOADING') {
    return (
      <section aria-label="Selected Plant Inspector" className="rounded-2xl border border-white/15 bg-[#0A1310] p-4 space-y-3">
        <div className="h-5 w-44 animate-pulse rounded bg-slate-800" />
        <div className="h-24 animate-pulse rounded-xl bg-slate-900" />
      </section>
    );
  }

  if (systemState === 'EMPTY' || !plant) {
    return (
      <section aria-label="Selected Plant Inspector" className="rounded-2xl border border-white/15 bg-[#0A1310] p-4 text-sm text-slate-300">
        No plant selected. Load a field mission to inspect crop diagnostics.
      </section>
    );
  }

  const badgeCls =
    plant.status === 'INFECTED'
      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
      : plant.status === 'TREATED'
      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200';

  return (
    <section
      aria-label="Selected Plant Inspector"
      className="rounded-2xl border border-emerald-500/25 bg-[#0A1310] p-4 text-slate-100 shadow-xl space-y-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <Crosshair className="h-3.5 w-3.5" />
            Selected Plant Inspector · SIMULATED
          </div>
          <h3 className="mt-1 text-lg font-extrabold text-white">
            {plant.id} · {plant.label}
          </h3>
          <p className="text-xs text-slate-300">
            {plant.cropType} · Coords ({plant.x}, {plant.z})
          </p>
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${badgeCls}`}>
          {plant.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-3">
          <div className="text-slate-300">Detected Condition</div>
          <div className="mt-1 font-bold text-white">{plant.disease}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-3">
          <div className="flex items-center justify-between text-slate-300">
            <span>Severity &amp; Conf.</span>
            <Activity className="h-3.5 w-3.5 text-cyan-300" />
          </div>
          <div className="mt-1 font-extrabold tabular-nums text-white">
            {plant.severity} · {plant.confidencePct}%
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0E1A16] p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
            <Pill className="h-3.5 w-3.5 text-emerald-300" />
            Prescribed Dosage
          </span>
          <span className="font-extrabold tabular-nums text-cyan-300">
            {plant.dosageMl > 0 ? `${plant.dosageMl} mL` : '0 mL'}
          </span>
        </div>
        <div className="mt-1 text-slate-300">{plant.prescribedFormula}</div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-300 pt-0.5">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          Treatment Status: <strong className="text-white">{plant.status}</strong>
        </span>
        <span className="tabular-nums">Last Scan: {plant.lastScanned}</span>
      </div>
    </section>
  );
};
