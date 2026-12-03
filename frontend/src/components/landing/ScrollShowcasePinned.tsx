import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Atom, Compass, ShieldCheck, Volume2 } from 'lucide-react';
import type { LiveKanmaniStats } from './HeroSpatialStack';

gsap.registerPlugin(ScrollTrigger);

interface ScrollShowcasePinnedProps {
  stats: LiveKanmaniStats;
}

const STEPS = [
  {
    num: '01',
    tag: 'GAZEBO HARMONIC 8.15 · LIVE TWIN',
    title: '360° LiDAR Navigation & Real-Time A* Detouring',
    body: 'Kanmani autonomously navigates four tomato rows, detects the unlisted obstacle crate at (-6m, -3m) via 360° GPU LiDAR, replans a collision-free corridor, and streams pose, camera RGB, and all 8 arm joints at 4 Hz to the web 3D twin.',
    accent: 'text-lime-300',
    ring: 'border-lime-400/40 bg-lime-400/15 text-lime-300',
    icon: Compass,
  },
  {
    num: '02',
    tag: 'PRIMARY 4-QUBIT PENNYLANE VQC',
    title: 'Entangled Data-Re-Uploading Leaf Pathology',
    body: 'Train-fitted PCA(4) leaf embeddings are re-uploaded across 4 parameterized RY/RZ + cyclic CNOT layers with 8 single- and two-qubit PauliZ observables—achieving 97.1% held-out accuracy with only 84 trainable parameters.',
    accent: 'text-cyan-300',
    ring: 'border-cyan-400/40 bg-cyan-400/15 text-cyan-300',
    icon: Atom,
  },
  {
    num: '03',
    tag: 'BILINGUAL VOICE & STAGE 4 SAFETY LOCK',
    title: 'Locked Kannada / English Advisor & Operator Gate',
    body: 'Upon returning to Base Camp (-9m, 0m), Kanmani speaks grounded pathology diagnostics in locked Kannada or English with switchable Female/Male neural voices and halts until an operator approves simulated bio-synthesis.',
    accent: 'text-emerald-300',
    ring: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300',
    icon: Volume2,
  },
];

export const ScrollShowcasePinned: React.FC<ScrollShowcasePinnedProps> = ({ stats }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    // Desktop + motion enabled: pinned scroll storytelling with SVG stroke draw-on
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const panels = gsap.utils.toArray<HTMLElement>('.showcase-panel');
        const connectors = gsap.utils.toArray<SVGPathElement>('.connector-draw');
        const nodes = gsap.utils.toArray<HTMLElement>('.timeline-node');

        gsap.set(panels, {
          autoAlpha: 0,
          yPercent: 8,
          clipPath: 'inset(10% 0% 10% 0% round 24px)',
        });
        gsap.set(panels[0], {
          autoAlpha: 1,
          yPercent: 0,
          clipPath: 'inset(0% 0% 0% 0% round 24px)',
        });
        gsap.set(connectors, { strokeDashoffset: 1 });
        gsap.set(connectors[0], { strokeDashoffset: 0 });
        gsap.set(nodes, { opacity: 0.48, scale: 0.985 });
        gsap.set(nodes[0], { opacity: 1, scale: 1 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: el,
            start: 'top top',
            end: '+=2200',
            pin: true,
            scrub: 0.85,
            anticipatePin: 1,
            onUpdate: (self) => {
              const idx = self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2;
              setActiveIndex((prev) => (prev === idx ? prev : idx));
            },
          },
        });

        // Transition 0 -> 1
        tl.to(panels[0], { autoAlpha: 0, yPercent: -6, clipPath: 'inset(0% 0% 14% 0% round 24px)', ease: 'none', duration: 0.45 }, 0.3)
          .to(nodes[0], { opacity: 0.48, scale: 0.985, ease: 'none', duration: 0.3 }, 0.3)
          .to(connectors[1], { strokeDashoffset: 0, ease: 'none', duration: 0.55 }, 0.28)
          .to(nodes[1], { opacity: 1, scale: 1, ease: 'none', duration: 0.35 }, 0.35)
          .to(panels[1], { autoAlpha: 1, yPercent: 0, clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none', duration: 0.45 }, 0.38)
          // Transition 1 -> 2
          .to(panels[1], { autoAlpha: 0, yPercent: -6, clipPath: 'inset(0% 0% 14% 0% round 24px)', ease: 'none', duration: 0.45 }, 1.1)
          .to(nodes[1], { opacity: 0.48, scale: 0.985, ease: 'none', duration: 0.3 }, 1.1)
          .to(connectors[2], { strokeDashoffset: 0, ease: 'none', duration: 0.55 }, 1.08)
          .to(nodes[2], { opacity: 1, scale: 1, ease: 'none', duration: 0.35 }, 1.15)
          .to(panels[2], { autoAlpha: 1, yPercent: 0, clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none', duration: 0.45 }, 1.18)
          // Hold final frame cleanly
          .to({}, { duration: 0.45 });
      }, sectionRef);

      return () => ctx.revert();
    });

    // Reduced motion or mobile: ensure connectors & active panel stay cleanly visible
    mm.add('(max-width: 1023px), (prefers-reduced-motion: reduce)', () => {
      const ctx = gsap.context(() => {
        gsap.set('.connector-draw', { strokeDashoffset: 0 });
        gsap.set('.timeline-node', { opacity: 1, scale: 1 });
      }, sectionRef);
      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id="solutions"
      ref={sectionRef}
      className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col justify-center px-4 py-20 sm:px-8"
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            Scroll-Driven Mission Choreography
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            From LiDAR Corridor to Entangled Quantum Decision
          </h2>
        </div>
        <span className="rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 font-mono text-[11px] text-slate-300">
          Stage {STEPS[activeIndex].num} / 03 · Scroll to Scrub Pipeline
        </span>
      </div>

      <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN: Interactive Stage Rail */}
        <div className="space-y-4 lg:col-span-5">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isActive = activeIndex === idx;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`timeline-node w-full rounded-2xl border p-5 text-left transition-colors ${
                  isActive
                    ? 'border-lime-400/45 bg-[#0E1E16]/90 shadow-lg'
                    : 'border-white/10 bg-[#09130E]/70 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${step.ring}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-mono text-[10px] font-bold tracking-wider text-slate-400">
                      STAGE {step.num} · {step.tag}
                    </div>
                    <h3 className="text-base font-bold text-white">{step.title}</h3>
                  </div>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{step.body}</p>
              </button>
            );
          })}
        </div>

        {/* CENTER INLINE SVG LINE CONNECTORS (stroke-dashoffset draw-on) */}
        <div aria-hidden="true" className="pointer-events-none hidden lg:col-span-1 lg:flex lg:items-center">
          <svg viewBox="0 0 90 360" className="h-[360px] w-full overflow-visible">
            <defs>
              <linearGradient id="connGrad0" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#84cc16" />
                <stop offset="100%" stopColor="#22d3ee" />
              </linearGradient>
              <linearGradient id="connGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
              <linearGradient id="connGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#bef264" />
              </linearGradient>
            </defs>
            {/* Base dim track paths */}
            <path d="M 0 60 C 45 60, 45 180, 90 180" fill="none" stroke="#183424" strokeWidth="2" />
            <path d="M 0 180 L 90 180" fill="none" stroke="#183424" strokeWidth="2" />
            <path d="M 0 300 C 45 300, 45 180, 90 180" fill="none" stroke="#183424" strokeWidth="2" />
            {/* Animated stroke-dashoffset draw-on connectors */}
            <path
              d="M 0 60 C 45 60, 45 180, 90 180"
              fill="none"
              stroke="url(#connGrad0)"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              className="connector-draw"
            />
            <path
              d="M 0 180 L 90 180"
              fill="none"
              stroke="url(#connGrad1)"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              className="connector-draw"
            />
            <path
              d="M 0 300 C 45 300, 45 180, 90 180"
              fill="none"
              stroke="url(#connGrad2)"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              className="connector-draw"
            />
            <circle cx="90" cy="180" r="5" fill="#84cc16" />
          </svg>
        </div>

        {/* RIGHT COLUMN: Pinned Morphing UI Preview Stage */}
        <div className="relative min-h-[420px] lg:col-span-6 lg:min-h-[460px]">
          {/* Panel 1: Gazebo LiDAR & A* Corridor Schematic */}
          <div
            className={`showcase-panel spatial-glass flex h-full flex-col justify-between rounded-3xl p-6 lg:absolute lg:inset-0 ${
              activeIndex === 0 ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-lime-300">
                STAGE 01 · GAZEBO HARMONIC LIDAR TWIN
              </span>
              <span className="rounded-full bg-lime-400/15 px-2.5 py-0.5 font-mono text-[10px] text-lime-300">
                360° GPU LiDAR
              </span>
            </div>

            <svg viewBox="0 0 440 240" className="my-4 w-full rounded-2xl border border-emerald-500/20 bg-[#06100b]">
              {/* Subtle grid */}
              {[80, 160, 240, 320, 400].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="240" stroke="#10291c" strokeWidth="1" />
              ))}
              {[60, 120, 180].map((y) => (
                <line key={y} x1="0" y1={y} x2="440" y2={y} stroke="#10291c" strokeWidth="1" />
              ))}
              {/* Base Camp */}
              <rect x="20" y="75" width="76" height="90" rx="10" fill="#0d261a" stroke="#84cc16" strokeWidth="1.5" />
              <text x="30" y="96" fill="#bef264" fontSize="9" fontFamily="JetBrains Mono, monospace">
                BASE CAMP
              </text>
              <text x="30" y="110" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono, monospace">
                (-9.0, 0.0)
              </text>
              {/* Crop beds */}
              {[42, 108, 174].map((cy, i) => (
                <g key={i}>
                  <rect x="190" y={cy} width="220" height="24" rx="6" fill="#132d1f" stroke="#22c55e" strokeOpacity="0.45" />
                  {[215, 255, 295, 335, 375].map((px) => (
                    <circle key={px} cx={px} cy={cy + 12} r="6" fill="#22c55e" opacity="0.85" />
                  ))}
                </g>
              ))}
              {/* Unlisted crate obstacle */}
              <rect x="134" y="136" width="26" height="26" rx="4" fill="#92400e" stroke="#fbbf24" strokeWidth="1.5" />
              <text x="122" y="176" fill="#fbbf24" fontSize="8" fontFamily="JetBrains Mono, monospace">
                CRATE (-6,-3)
              </text>
              {/* A* Detour Path */}
              <path
                d="M 65 120 Q 115 110, 146 95 T 215 84 L 255 84"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              {/* Rover + LiDAR ring */}
              <circle cx="148" cy="95" r="34" fill="#22d3ee" fillOpacity="0.08" stroke="#22d3ee" strokeOpacity="0.45" strokeDasharray="3 3" />
              <rect x="137" y="87" width="22" height="16" rx="4" fill="#f8fafc" stroke="#84cc16" strokeWidth="1.8" />
              <circle cx="215" cy="54" r="9" fill="none" stroke="#22d3ee" strokeWidth="2" />
              <text x="206" y="34" fill="#67e8f9" fontSize="9" fontFamily="JetBrains Mono, monospace">
                T-01
              </text>
            </svg>

            <div className="grid grid-cols-3 gap-3 font-mono text-xs">
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <div className="text-[10px] text-slate-400">Sensor Suite</div>
                <div className="font-bold text-white">360° + RGB</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <div className="text-[10px] text-slate-400">Manipulators</div>
                <div className="font-bold text-lime-300">Dual 4-DOF</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <div className="text-[10px] text-slate-400">Web Bridge</div>
                <div className="font-bold text-cyan-300">4 Hz WS Twin</div>
              </div>
            </div>
          </div>

          {/* Panel 2: Entangled 4-Qubit Quantum VQC */}
          <div
            className={`showcase-panel spatial-glass flex h-full flex-col justify-between rounded-3xl p-6 lg:absolute lg:inset-0 ${
              activeIndex === 1 ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-cyan-300">
                STAGE 02 · PRIMARY 4-QUBIT ENTANGLED VQC
              </span>
              <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 font-mono text-[10px] text-cyan-200">
                {stats.qParams} Trainable Params
              </span>
            </div>

            <div className="my-4 space-y-4 rounded-2xl border border-cyan-400/25 bg-[#060f12] p-4">
              <svg viewBox="0 0 460 120" className="w-full">
                {[0, 1, 2, 3].map((q) => {
                  const y = 18 + q * 28;
                  return (
                    <g key={q}>
                      <text x="4" y={y + 4} fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                        q{q}
                      </text>
                      <line x1="22" y1={y} x2="452" y2={y} stroke="#1a3b42" strokeWidth="1.5" />
                      {[32, 122, 212, 302].map((lx, li) => (
                        <g key={li}>
                          <rect x={lx} y={y - 10} width="58" height="20" rx="4" fill="#0d2c3c" stroke="#22d3ee" strokeWidth="1" />
                          <text x={lx + 4} y={y + 3} fill="#67e8f9" fontSize="7" fontFamily="JetBrains Mono, monospace">
                            RY(αx+θ)
                          </text>
                          <line
                            x1={lx + 72}
                            y1={y}
                            x2={lx + 72}
                            y2={18 + ((q + 1) % 4) * 28}
                            stroke="#84cc16"
                            strokeWidth="1.1"
                          />
                          <circle cx={lx + 72} cy={y} r="2.8" fill="#84cc16" />
                        </g>
                      ))}
                      <rect x="392" y={y - 10} width="60" height="20" rx="4" fill="#133a2c" stroke="#22c55e" strokeWidth="1" />
                      <text x="396" y={y + 3} fill="#86efac" fontSize="7.4" fontFamily="JetBrains Mono, monospace">
                        ⟨Z{q}⟩⟨Z{q}Z{(q + 1) % 4}⟩
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 p-2.5">
                  <div className="text-[10px] text-cyan-200">4q VQC (Primary)</div>
                  <div className="text-lg font-extrabold text-white">{stats.qAcc}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <div className="text-[10px] text-slate-400">PCA-4 LR / MLP</div>
                  <div className="text-lg font-bold text-emerald-300">
                    {stats.pca4LrAcc} / {stats.pca4MlpAcc}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <div className="text-[10px] text-slate-400">ResNet18 (8.4M)</div>
                  <div className="text-lg font-bold text-lime-300">{stats.cAcc}</div>
                </div>
              </div>
            </div>

            <p className="font-mono text-[11px] text-slate-400">
              Identical train/val/test PlantVillage split (n={stats.n}). Runs on PennyLane{' '}
              <code className="text-cyan-300">default.qubit</code> statevector simulation with
              100,000× fewer classifier parameters than ResNet18.
            </p>
          </div>

          {/* Panel 3: Bilingual Voice & Safety Confirmation Gate */}
          <div
            className={`showcase-panel spatial-glass flex h-full flex-col justify-between rounded-3xl p-6 lg:absolute lg:inset-0 ${
              activeIndex === 2 ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-emerald-300">
                STAGE 03 · BILINGUAL VOICE &amp; SAFETY LOCK
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] text-emerald-200">
                <ShieldCheck className="h-3 w-3" /> Operator Confirmation
              </span>
            </div>

            <div className="my-4 space-y-4">
              <div className="rounded-2xl border border-emerald-400/25 bg-[#071510] p-4">
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                  <span>KANMANI LOCKED VOICE STREAM</span>
                  <span className="text-lime-300">kn-IN · Sapna / Gagan Neural</span>
                </div>
                <p className="mt-2 font-kannada text-sm leading-relaxed text-emerald-100">
                  “ಪ್ರಾಥಮಿಕ 4-ಕ್ಯೂಬಿಟ್ ಕ್ವಾಂಟಮ್ ಮಾದರಿಯು ಟೊಮೆಟೊ ಎಲೆಯನ್ನು ಪರಿಶೀಲಿಸಿದೆ. ಹಂತ 4 ಸಿಮ್ಯುಲೇಟೆಡ್
                  ಮಿಶ್ರಣಕ್ಕೆ ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ.”
                </p>
                {/* Inline vector waveform */}
                <svg viewBox="0 0 360 38" className="mt-3 h-8 w-full">
                  {Array.from({ length: 36 }, (_, i) => {
                    const h = 6 + Math.abs(Math.sin(i * 0.55) * 22);
                    return (
                      <rect
                        key={i}
                        x={i * 10 + 2}
                        y={(38 - h) / 2}
                        width="5"
                        height={h}
                        rx="2.5"
                        fill={i % 3 === 0 ? '#22d3ee' : '#84cc16'}
                        opacity="0.85"
                      />
                    );
                  })}
                </svg>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5 font-mono text-[11px] text-cyan-200">
                {`{"state":"STAGE_3_RETURN_TO_CAMP","voice":"FEMALE","lang":"kn","action":"AWAIT_OPERATOR_CONFIRMATION"}`}
              </div>
            </div>

            <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
              <span>Ollama Local RAG (gemma3 / qwen2.5)</span>
              <span className="text-emerald-300">Zero Unverified Chemical Prescriptions</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
