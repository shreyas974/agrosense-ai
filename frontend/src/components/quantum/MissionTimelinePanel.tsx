import React from 'react';
import { CheckCircle2, CircleDot, Clock } from 'lucide-react';
import { MissionTimelineEvent, SystemStateMode } from '../../fixtures/fixtures';

interface MissionTimelinePanelProps {
  events: MissionTimelineEvent[];
  systemState: SystemStateMode;
}

export const MissionTimelinePanel: React.FC<MissionTimelinePanelProps> = ({
  events,
  systemState,
}) => {
  if (systemState === 'LOADING') {
    return (
      <section aria-label="Mission Timeline" className="rounded-2xl border border-white/15 bg-[#0A1310] p-4 space-y-2.5">
        <div className="h-5 w-36 animate-pulse rounded bg-slate-800" />
        <div className="h-28 animate-pulse rounded-xl bg-slate-900" />
      </section>
    );
  }

  return (
    <section
      aria-label="Mission Timeline"
      className="rounded-2xl border border-emerald-500/25 bg-[#0A1310] p-4 text-slate-100 shadow-xl space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-emerald-300">
          Autonomous Defense Loop Timeline
        </h3>
        <span className="text-xs text-slate-300 tabular-nums">
          {events.filter((e) => e.status === 'COMPLETED').length}/{events.length} Done
        </span>
      </div>

      {systemState === 'EMPTY' ? (
        <p className="text-xs text-slate-300 py-4">
          Timeline idle. Start a sample defense mission to track detection-to-treatment events.
        </p>
      ) : (
        <ol className="space-y-2.5">
          {events.map((ev) => {
            const active = ev.status === 'ACTIVE';
            const done = ev.status === 'COMPLETED';
            return (
              <li
                key={ev.id}
                className={`rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                  active
                    ? 'border-cyan-400/60 bg-cyan-500/15'
                    : done
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-white/10 bg-[#0E1A16]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    ) : active ? (
                      <CircleDot className="h-4 w-4 shrink-0 text-cyan-300 mt-0.5" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-white">{ev.title}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {ev.detail}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-300 tabular-nums">
                    {ev.timestamp}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
