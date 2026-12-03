import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Atom, CheckCircle2, Cpu, Radio, ShieldCheck, Volume2 } from 'lucide-react';

export interface LiveKanmaniStats {
  qAcc: string;
  cAcc: string;
  pca4LrAcc: string;
  pca4MlpAcc: string;
  n: number;
  qParams: number;
  qDepth: number;
  qGates: number;
  qLatencyMs: string;
}

interface HeroSpatialStackProps {
  stats: LiveKanmaniStats;
}

export const HeroSpatialStack: React.FC<HeroSpatialStackProps> = ({ stats }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const frontChipRef = useRef<HTMLDivElement | null>(null);
  const backCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const stack = stackRef.current;
    if (!stage || !stack) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // Gentle weightless ambient float (GPU transform-only)
        gsap.to(stack, {
          y: -10,
          duration: 3.6,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });

        // Draw hero inline circuit bus lines once on load
        gsap.fromTo(
          '.hero-circuit-stroke',
          { strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 1.35,
            stagger: 0.08,
            ease: 'power3.out',
            delay: 0.35,
          }
        );

        // 120fps pointer-driven 3D perspective tilt via gsap.quickTo
        const rotXTo = gsap.quickTo(stack, 'rotateX', { duration: 0.45, ease: 'power3.out' });
        const rotYTo = gsap.quickTo(stack, 'rotateY', { duration: 0.45, ease: 'power3.out' });
        const frontXTo = frontChipRef.current
          ? gsap.quickTo(frontChipRef.current, 'x', { duration: 0.5, ease: 'power3.out' })
          : null;
        const frontYTo = frontChipRef.current
          ? gsap.quickTo(frontChipRef.current, 'y', { duration: 0.5, ease: 'power3.out' })
          : null;
        const backXTo = backCardRef.current
          ? gsap.quickTo(backCardRef.current, 'x', { duration: 0.55, ease: 'power3.out' })
          : null;
        const backYTo = backCardRef.current
          ? gsap.quickTo(backCardRef.current, 'y', { duration: 0.55, ease: 'power3.out' })
          : null;

        const onPointerMove = (e: PointerEvent) => {
          const rect = stage.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return;
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          rotYTo(nx * 14);
          rotXTo(-ny * 11);
          frontXTo?.(nx * 18);
          frontYTo?.(ny * 14);
          backXTo?.(-nx * 14);
          backYTo?.(-ny * 10);
        };

        const onPointerLeave = () => {
          rotXTo(0);
          rotYTo(0);
          frontXTo?.(0);
          frontYTo?.(0);
          backXTo?.(0);
          backYTo?.(0);
        };

        stage.addEventListener('pointermove', onPointerMove, { passive: true });
        stage.addEventListener('pointerleave', onPointerLeave, { passive: true });

        return () => {
          stage.removeEventListener('pointermove', onPointerMove);
          stage.removeEventListener('pointerleave', onPointerLeave);
        };
      }, stageRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={stageRef}
      className="perspective-stage relative mx-auto flex min-h-[420px] w-full max-w-[540px] items-center justify-center py-6 select-none"
    >
      {/* Ambient static radial depth glow (never animated) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full opacity-60 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 38% 35%, rgba(34,211,238,0.22), transparent 55%), radial-gradient(circle at 70% 72%, rgba(132,204,22,0.20), transparent 52%)',
        }}
      />

      <div ref={stackRef} className="preserve-3d relative w-full">
        {/* BACK DEPTH LAYER: 4-Qubit Entangled Circuit Blueprint */}
        <div
          ref={backCardRef}
          className="hero-stack-card spatial-glass absolute -top-8 -right-2 hidden w-[82%] rounded-2xl p-4 sm:block"
          style={{ transform: 'translate3d(0, 0, -34px)' }}
        >
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-cyan-300/90">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Atom className="h-3.5 w-3.5" /> 4-QUBIT ENTANGLED DATA-RE-UPLOADING
            </span>
            <span className="text-slate-400">
              Depth {stats.qDepth} · {stats.qGates} Gates
            </span>
          </div>
          <svg
            viewBox="0 0 380 86"
            className="w-full"
            aria-label="Four qubit PennyLane data re-uploading quantum circuit"
          >
            {[0, 1, 2, 3].map((q) => {
              const y = 14 + q * 20;
              return (
                <g key={q}>
                  <text x="4" y={y + 3} fill="#64748b" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    q{q}
                  </text>
                  <path
                    d={`M 20 ${y} L 368 ${y}`}
                    fill="none"
                    stroke="#1e3a34"
                    strokeWidth="1.2"
                    pathLength={1}
                    strokeDasharray={1}
                    className="hero-circuit-stroke"
                  />
                  {[46, 134, 222].map((gx, gi) => (
                    <g key={gi}>
                      <rect
                        x={gx}
                        y={y - 7}
                        width="44"
                        height="14"
                        rx="3"
                        fill="#0b2432"
                        stroke="#22d3ee"
                        strokeOpacity="0.65"
                        strokeWidth="0.9"
                      />
                      <text x={gx + 6} y={y + 2.5} fill="#67e8f9" fontSize="6.5" fontFamily="JetBrains Mono, monospace">
                        RY·RZ
                      </text>
                      <line
                        x1={gx + 58}
                        y1={y}
                        x2={gx + 58}
                        y2={14 + ((q + 1) % 4) * 20}
                        stroke="#84cc16"
                        strokeOpacity="0.55"
                        strokeWidth="1"
                      />
                      <circle cx={gx + 58} cy={y} r="2.2" fill="#84cc16" />
                    </g>
                  ))}
                  <rect
                    x="318"
                    y={y - 7}
                    width="48"
                    height="14"
                    rx="3"
                    fill="#123225"
                    stroke="#22c55e"
                    strokeOpacity="0.7"
                    strokeWidth="0.9"
                  />
                  <text x="323" y={y + 2.5} fill="#86efac" fontSize="6.8" fontFamily="JetBrains Mono, monospace">
                    ⟨Z{q}Z{(q + 1) % 4}⟩
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* PRIMARY MID LAYER: Quantum VQC Telemetry Card */}
        <div
          className="hero-stack-card spatial-glass relative z-10 mt-10 rounded-3xl p-6"
          style={{ transform: 'translate3d(0, 0, 20px)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-400/15 px-3 py-1 font-mono text-[10px] font-bold text-cyan-200">
              <Atom className="h-3.5 w-3.5" /> PRIMARY QUANTUM CLASSIFIER
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Held-Out n={stats.n}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/30 p-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/90">
                4-Qubit PennyLane VQC
              </div>
              <div className="mt-1.5 text-3xl font-extrabold tabular-nums text-white">
                {stats.qAcc}
              </div>
              <div className="mt-1 font-mono text-[11px] text-cyan-200">
                {stats.qParams} trainable params · {stats.qLatencyMs}ms
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Classical CNN Ref
              </div>
              <div className="mt-1.5 text-3xl font-extrabold tabular-nums text-lime-300">
                {stats.cAcc}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                8,395,780 head params
              </div>
            </div>
          </div>

          {/* Parameter Efficiency Visual Bar (pure transform scaleX) */}
          <div className="mt-5 space-y-2.5 rounded-2xl border border-white/10 bg-black/35 p-3.5 font-mono text-[11px]">
            <div className="flex items-center justify-between text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-cyan-300" /> Same 4-d PCA Feature Space
              </span>
              <span className="text-lime-300 font-bold">Quantum Leads +0.5% to +1.0%</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
              <div className="rounded-lg border border-cyan-400/40 bg-cyan-400/15 py-1.5">
                <div className="text-cyan-200">4q VQC</div>
                <div className="text-sm font-extrabold text-white">{stats.qAcc}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] py-1.5">
                <div className="text-slate-400">PCA-4 LR</div>
                <div className="text-sm font-bold text-emerald-300">{stats.pca4LrAcc}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] py-1.5">
                <div className="text-slate-400">PCA-4 MLP</div>
                <div className="text-sm font-bold text-slate-200">{stats.pca4MlpAcc}</div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Zero leakage · dHash deduplicated PlantVillage
            </span>
            <span className="font-mono text-[10px] text-slate-500">default.qubit</span>
          </div>
        </div>

        {/* FRONT FLOATING CHIP: Gazebo Live Twin & Voice Status */}
        <div
          ref={frontChipRef}
          className="hero-stack-card spatial-glass relative z-20 -mt-5 ml-auto flex w-[88%] flex-wrap items-center justify-between gap-2 rounded-2xl border-lime-400/35 px-4 py-3 sm:w-[78%]"
          style={{ transform: 'translate3d(0, 0, 56px)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime-400 text-[#07100B]">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <div className="font-mono text-[11px] font-bold text-white">
                Gazebo Harmonic 8.15 Twin
              </div>
              <div className="font-mono text-[10px] text-lime-300">
                360° LiDAR · 8 Arm Joints · 4 Hz WS
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-cyan-200">
            <Volume2 className="h-3 w-3 text-cyan-300" /> EN / <span className="font-kannada">ಕನ್ನಡ</span>
          </span>
        </div>
      </div>
    </div>
  );
};
