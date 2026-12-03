import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Atom, CheckCircle2, Radio, ShieldCheck, Volume2 } from 'lucide-react';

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
        gsap.to(stack, {
          y: -8,
          duration: 3.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });

        gsap.fromTo(
          '.hero-circuit-stroke',
          { strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 1.35,
            stagger: 0.08,
            ease: 'power3.out',
            delay: 0.3,
          }
        );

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
          rotYTo(nx * 13);
          rotXTo(-ny * 10);
          frontXTo?.(nx * 16);
          frontYTo?.(ny * 12);
          backXTo?.(-nx * 12);
          backYTo?.(-ny * 9);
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
      className="perspective-stage relative mx-auto flex min-h-[430px] w-full max-w-[540px] items-center justify-center py-6 select-none"
    >
      {/* Subtle architectural botanical halo (static, never animated) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full opacity-55 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 32% 28%, rgba(19,111,58,0.18), transparent 58%), radial-gradient(circle at 74% 72%, rgba(154,91,6,0.14), transparent 55%)',
        }}
      />

      <div ref={stackRef} className="preserve-3d relative w-full">
        {/* BACK LAYER: 4-Qubit Optical Specimen Blueprint */}
        <div
          ref={backCardRef}
          className="hero-stack-card specimen-glass absolute -top-9 -right-1 hidden w-[84%] rounded-2xl p-4 text-white sm:block"
          style={{ transform: 'translate3d(0, 0, -32px)' }}
        >
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-emerald-200">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Atom className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              4-qubit entangled re-uploading circuit
            </span>
            <span className="text-emerald-200/70">
              Depth {stats.qDepth} / {stats.qGates} gates
            </span>
          </div>
          <svg
            viewBox="0 0 380 86"
            className="w-full"
            role="img"
            aria-label="Four qubit PennyLane data re-uploading quantum circuit diagram"
          >
            {[0, 1, 2, 3].map((q) => {
              const y = 14 + q * 20;
              return (
                <g key={q}>
                  <text x="4" y={y + 3} fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    q{q}
                  </text>
                  <path
                    d={`M 20 ${y} L 368 ${y}`}
                    fill="none"
                    stroke="#2c5340"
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
                        fill="#143525"
                        stroke="#6ee7b7"
                        strokeOpacity="0.6"
                        strokeWidth="0.9"
                      />
                      <text x={gx + 6} y={y + 2.5} fill="#d1fae5" fontSize="6.5" fontFamily="JetBrains Mono, monospace">
                        RY·RZ
                      </text>
                      <line
                        x1={gx + 58}
                        y1={y}
                        x2={gx + 58}
                        y2={14 + ((q + 1) % 4) * 20}
                        stroke="#fbbf24"
                        strokeOpacity="0.7"
                        strokeWidth="1"
                      />
                      <circle cx={gx + 58} cy={y} r="2.2" fill="#fbbf24" />
                    </g>
                  ))}
                  <rect
                    x="318"
                    y={y - 7}
                    width="48"
                    height="14"
                    rx="3"
                    fill="#1c3f2c"
                    stroke="#a7f3d0"
                    strokeOpacity="0.7"
                    strokeWidth="0.9"
                  />
                  <text x="323" y={y + 2.5} fill="#ecfdf5" fontSize="6.8" fontFamily="JetBrains Mono, monospace">
                    ⟨Z{q}Z{(q + 1) % 4}⟩
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* PRIMARY MID LAYER: High-Contrast Botanical Field Instrument Card */}
        <div
          className="hero-stack-card relative z-10 mt-10 rounded-3xl border border-[var(--border-subtle)] bg-white p-6 shadow-[0_24px_60px_rgba(15,36,25,0.12)]"
          style={{ transform: 'translate3d(0, 0, 22px)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F2EA] px-3 py-1 font-display text-xs font-semibold text-[#0E582D]">
              <Atom className="h-3.5 w-3.5" aria-hidden="true" />
              Primary quantum classifier
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--text-muted)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              Held-out n={stats.n}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl border border-[#136F3A]/25 bg-[#F2F7F3] p-4">
              <div className="text-xs font-medium text-[#136F3A]">4-qubit PennyLane VQC</div>
              <div className="mt-1 font-display text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                {stats.qAcc}
              </div>
              <div className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                {stats.qParams} params, {stats.qLatencyMs} ms
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#FAFBF8] p-4">
              <div className="text-xs font-medium text-[var(--text-muted)]">Classical ResNet18 ref</div>
              <div className="mt-1 font-display text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                {stats.cAcc}
              </div>
              <div className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                8,395,780 head params
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[#F7F9F4] p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
              <span>Identical PCA(4) compressed space</span>
              <span className="font-mono font-semibold text-[#9A5B06]">+0.5% to +1.0% lead</span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
              <div className="rounded-xl border border-[#136F3A]/35 bg-white py-2">
                <div className="text-[10px] text-[#136F3A]">4q VQC</div>
                <div className="text-sm font-bold text-[var(--text-primary)]">{stats.qAcc}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-white py-2">
                <div className="text-[10px] text-[var(--text-muted)]">PCA-4 LR</div>
                <div className="text-sm font-bold text-[var(--text-primary)]">{stats.pca4LrAcc}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-white py-2">
                <div className="text-[10px] text-[var(--text-muted)]">PCA-4 MLP</div>
                <div className="text-sm font-bold text-[var(--text-primary)]">{stats.pca4MlpAcc}</div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              dHash deduplicated PlantVillage splits
            </span>
            <span className="font-mono text-[10px]">default.qubit</span>
          </div>
        </div>

        {/* FRONT FLOATING CHIP: Live Gazebo Bridge & Bilingual Voice */}
        <div
          ref={frontChipRef}
          className="hero-stack-card specimen-glass relative z-20 -mt-5 ml-auto flex w-[88%] flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-white sm:w-[80%]"
          style={{ transform: 'translate3d(0, 0, 56px)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#136F3A] text-white">
              <Radio className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-white">Gazebo Harmonic 8.15 twin</div>
              <div className="font-mono text-[10px] text-emerald-200/85">
                360° LiDAR, 8 arm joints, 4 Hz stream
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-[10px] text-amber-200">
            <Volume2 className="h-3 w-3" aria-hidden="true" /> EN / <span className="font-kannada">ಕನ್ನಡ</span>
          </span>
        </div>
      </div>
    </div>
  );
};
