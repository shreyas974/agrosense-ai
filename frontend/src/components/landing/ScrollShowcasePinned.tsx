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
    stepNum: 'Step 1',
    title: 'LiDAR corridor navigation and A* obstacle detouring',
    body: 'The Gazebo Harmonic rover traverses four tomato rows, detects the unlisted obstacle crate at (-6 m, -3 m) via 360° GPU LiDAR, replans a collision-free corridor, and streams pose, RGB camera frames, and all 8 arm joints at 4 Hz.',
    icon: Compass,
  },
  {
    stepNum: 'Step 2',
    title: 'Primary 4-qubit entangled leaf pathology classification',
    body: 'Train-fitted PCA(4) leaf embeddings are re-uploaded across four parameterized RY/RZ and cyclic CNOT layers with 8 single- and two-qubit PauliZ observables, reaching 97.1% held-out accuracy with 84 trainable parameters.',
    icon: Atom,
  },
  {
    stepNum: 'Step 3',
    title: 'Locked bilingual voice reporting and operator safety gate',
    body: 'Back at Base Camp (-9 m, 0 m), Kanmani speaks grounded diagnostic guidance in locked Kannada or English with switchable Female and Male neural voices, pausing until an operator confirms simulated bio-mixing.',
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

    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const panels = gsap.utils.toArray<HTMLElement>('.showcase-panel');
        const connectors = gsap.utils.toArray<SVGPathElement>('.connector-draw');
        const nodes = gsap.utils.toArray<HTMLElement>('.timeline-node');

        gsap.set(panels, {
          autoAlpha: 0,
          yPercent: 7,
          clipPath: 'inset(8% 0% 8% 0% round 24px)',
        });
        gsap.set(panels[0], {
          autoAlpha: 1,
          yPercent: 0,
          clipPath: 'inset(0% 0% 0% 0% round 24px)',
        });
        gsap.set(connectors, { strokeDashoffset: 1 });
        gsap.set(connectors[0], { strokeDashoffset: 0 });
        gsap.set(nodes, { opacity: 0.55, scale: 0.985 });
        gsap.set(nodes[0], { opacity: 1, scale: 1 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: el,
            start: 'top top',
            end: '+=2100',
            pin: true,
            scrub: 0.85,
            anticipatePin: 1,
            onUpdate: (self) => {
              const idx = self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2;
              setActiveIndex((prev) => (prev === idx ? prev : idx));
            },
          },
        });

        tl.to(panels[0], { autoAlpha: 0, yPercent: -6, clipPath: 'inset(0% 0% 12% 0% round 24px)', ease: 'none', duration: 0.45 }, 0.3)
          .to(nodes[0], { opacity: 0.55, scale: 0.985, ease: 'none', duration: 0.3 }, 0.3)
          .to(connectors[1], { strokeDashoffset: 0, ease: 'none', duration: 0.55 }, 0.28)
          .to(nodes[1], { opacity: 1, scale: 1, ease: 'none', duration: 0.35 }, 0.35)
          .to(panels[1], { autoAlpha: 1, yPercent: 0, clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none', duration: 0.45 }, 0.38)
          .to(panels[1], { autoAlpha: 0, yPercent: -6, clipPath: 'inset(0% 0% 12% 0% round 24px)', ease: 'none', duration: 0.45 }, 1.1)
          .to(nodes[1], { opacity: 0.55, scale: 0.985, ease: 'none', duration: 0.3 }, 1.1)
          .to(connectors[2], { strokeDashoffset: 0, ease: 'none', duration: 0.55 }, 1.08)
          .to(nodes[2], { opacity: 1, scale: 1, ease: 'none', duration: 0.35 }, 1.15)
          .to(panels[2], { autoAlpha: 1, yPercent: 0, clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none', duration: 0.45 }, 1.18)
          .to({}, { duration: 0.42 });
      }, sectionRef);

      return () => ctx.revert();
    });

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
      id="mission-sequence"
      ref={sectionRef}
      className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col justify-center px-4 py-20 sm:px-8"
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="max-w-2xl">
          <h2
            className="font-display font-bold tracking-tight text-[var(--text-primary)]"
            style={{ fontSize: 'var(--type-h2)', lineHeight: 1.08 }}
          >
            How one field pass moves from canopy scan to verified action
          </h2>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-white px-4 py-1.5 font-mono text-xs font-medium text-[var(--text-muted)]">
          {STEPS[activeIndex].stepNum} of 3 — scroll to advance
        </span>
      </div>

      <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN: Sequence Rail */}
        <div className="space-y-4 lg:col-span-5">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isActive = activeIndex === idx;
            return (
              <button
                key={step.stepNum}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`timeline-node w-full rounded-2xl border p-5 text-left transition-colors ${
                  isActive
                    ? 'border-[var(--accent-primary)] bg-white shadow-[0_14px_34px_rgba(15,36,25,0.08)]'
                    : 'border-[var(--border-subtle)] bg-white/65 hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isActive
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[#E6ECE1] text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-mono text-[11px] font-semibold text-[#9A5B06]">
                      {step.stepNum}
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[var(--text-primary)]">
                      {step.title}
                    </h3>
                  </div>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)]">{step.body}</p>
              </button>
            );
          })}
        </div>

        {/* CENTER INLINE SVG CONNECTORS (stroke-dashoffset draw-on) */}
        <div aria-hidden="true" className="pointer-events-none hidden lg:col-span-1 lg:flex lg:items-center">
          <svg viewBox="0 0 90 360" className="h-[360px] w-full overflow-visible">
            <path d="M 0 60 C 45 60, 45 180, 90 180" fill="none" stroke="#CBD5C5" strokeWidth="2" />
            <path d="M 0 180 L 90 180" fill="none" stroke="#CBD5C5" strokeWidth="2" />
            <path d="M 0 300 C 45 300, 45 180, 90 180" fill="none" stroke="#CBD5C5" strokeWidth="2" />
            <path
              d="M 0 60 C 45 60, 45 180, 90 180"
              fill="none"
              stroke="#136F3A"
              strokeWidth="2.6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              className="connector-draw"
            />
            <path
              d="M 0 180 L 90 180"
              fill="none"
              stroke="#9A5B06"
              strokeWidth="2.6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              className="connector-draw"
            />
            <path
              d="M 0 300 C 45 300, 45 180, 90 180"
              fill="none"
              stroke="#0F2419"
              strokeWidth="2.6"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              className="connector-draw"
            />
            <circle cx="90" cy="180" r="5" fill="#136F3A" />
          </svg>
        </div>

        {/* RIGHT COLUMN: Optical Specimen Stage */}
        <div className="relative min-h-[430px] lg:col-span-6 lg:min-h-[470px]">
          {/* Panel 1: LiDAR & A* Corridor */}
          <div
            className={`showcase-panel specimen-glass flex h-full flex-col justify-between rounded-3xl p-6 text-white lg:absolute lg:inset-0 ${
              activeIndex === 0 ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-white">Gazebo Harmonic LiDAR corridor</span>
              <span className="rounded-full bg-white/10 px-3 py-0.5 font-mono text-[11px] text-emerald-200">
                360° GPU scan
              </span>
            </div>

            <svg
              viewBox="0 0 440 240"
              className="my-4 w-full rounded-2xl border border-white/10 bg-[#08150E]"
              role="img"
              aria-label="Autonomous rover A-star corridor avoiding crate obstacle"
            >
              {[80, 160, 240, 320, 400].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="240" stroke="#163222" strokeWidth="1" />
              ))}
              {[60, 120, 180].map((y) => (
                <line key={y} x1="0" y1={y} x2="440" y2={y} stroke="#163222" strokeWidth="1" />
              ))}
              <rect x="20" y="75" width="76" height="90" rx="10" fill="#102C1D" stroke="#6ee7b7" strokeWidth="1.5" />
              <text x="29" y="96" fill="#d1fae5" fontSize="9" fontFamily="JetBrains Mono, monospace">
                Base Camp
              </text>
              <text x="29" y="110" fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                (-9.0, 0.0)
              </text>
              {[42, 108, 174].map((cy, i) => (
                <g key={i}>
                  <rect x="190" y={cy} width="220" height="24" rx="6" fill="#153423" stroke="#34d399" strokeOpacity="0.4" />
                  {[215, 255, 295, 335, 375].map((px) => (
                    <circle key={px} cx={px} cy={cy + 12} r="6" fill="#22c55e" opacity="0.88" />
                  ))}
                </g>
              ))}
              <rect x="134" y="136" width="26" height="26" rx="4" fill="#9a5b06" stroke="#fbbf24" strokeWidth="1.5" />
              <text x="118" y="176" fill="#fde68a" fontSize="8" fontFamily="JetBrains Mono, monospace">
                Crate (-6,-3)
              </text>
              <path
                d="M 65 120 Q 115 110, 146 95 T 215 84 L 255 84"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              <circle cx="148" cy="95" r="34" fill="#6ee7b7" fillOpacity="0.08" stroke="#6ee7b7" strokeOpacity="0.45" strokeDasharray="3 3" />
              <rect x="137" y="87" width="22" height="16" rx="4" fill="#f8fafc" stroke="#136F3A" strokeWidth="1.8" />
              <circle cx="215" cy="54" r="9" fill="none" stroke="#fbbf24" strokeWidth="2" />
              <text x="206" y="34" fill="#fde68a" fontSize="9" fontFamily="JetBrains Mono, monospace">
                T-01
              </text>
            </svg>

            <div className="grid grid-cols-3 gap-3 font-mono text-xs">
              <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                <div className="text-[10px] text-emerald-200/70">Sensors</div>
                <div className="font-bold text-white">360° + RGB</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                <div className="text-[10px] text-emerald-200/70">Arms</div>
                <div className="font-bold text-amber-300">Dual 4-DOF</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                <div className="text-[10px] text-emerald-200/70">Twin Rate</div>
                <div className="font-bold text-emerald-300">4 Hz WebSocket</div>
              </div>
            </div>
          </div>

          {/* Panel 2: Entangled 4-Qubit Quantum VQC */}
          <div
            className={`showcase-panel specimen-glass flex h-full flex-col justify-between rounded-3xl p-6 text-white lg:absolute lg:inset-0 ${
              activeIndex === 1 ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-white">4-qubit entangled re-uploading VQC</span>
              <span className="rounded-full bg-white/10 px-3 py-0.5 font-mono text-[11px] text-amber-200">
                {stats.qParams} trainable params
              </span>
            </div>

            <div className="my-4 space-y-4 rounded-2xl border border-white/10 bg-[#08150E] p-4">
              <svg viewBox="0 0 460 120" className="w-full" role="img" aria-label="4-layer entangled quantum classifier">
                {[0, 1, 2, 3].map((q) => {
                  const y = 18 + q * 28;
                  return (
                    <g key={q}>
                      <text x="4" y={y + 4} fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                        q{q}
                      </text>
                      <line x1="22" y1={y} x2="452" y2={y} stroke="#234736" strokeWidth="1.5" />
                      {[32, 122, 212, 302].map((lx, li) => (
                        <g key={li}>
                          <rect x={lx} y={y - 10} width="58" height="20" rx="4" fill="#123123" stroke="#6ee7b7" strokeWidth="1" />
                          <text x={lx + 4} y={y + 3} fill="#d1fae5" fontSize="7" fontFamily="JetBrains Mono, monospace">
                            RY(αx+θ)
                          </text>
                          <line
                            x1={lx + 72}
                            y1={y}
                            x2={lx + 72}
                            y2={18 + ((q + 1) % 4) * 28}
                            stroke="#fbbf24"
                            strokeWidth="1.1"
                          />
                          <circle cx={lx + 72} cy={y} r="2.8" fill="#fbbf24" />
                        </g>
                      ))}
                      <rect x="392" y={y - 10} width="60" height="20" rx="4" fill="#183d2a" stroke="#a7f3d0" strokeWidth="1" />
                      <text x="396" y={y + 3} fill="#ecfdf5" fontSize="7.4" fontFamily="JetBrains Mono, monospace">
                        ⟨Z{q}⟩⟨Z{q}Z{(q + 1) % 4}⟩
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-2.5">
                  <div className="text-[10px] text-emerald-200">4q VQC</div>
                  <div className="text-lg font-bold text-white">{stats.qAcc}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                  <div className="text-[10px] text-emerald-200/70">PCA-4 LR / MLP</div>
                  <div className="text-lg font-bold text-amber-200">
                    {stats.pca4LrAcc} / {stats.pca4MlpAcc}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                  <div className="text-[10px] text-emerald-200/70">ResNet18 (8.4M)</div>
                  <div className="text-lg font-bold text-emerald-200">{stats.cAcc}</div>
                </div>
              </div>
            </div>

            <p className="font-mono text-[11px] text-emerald-100/75">
              Measured on n={stats.n} untouched PlantVillage leaves via PennyLane <code>default.qubit</code> statevector simulation.
            </p>
          </div>

          {/* Panel 3: Bilingual Voice & Safety Gate */}
          <div
            className={`showcase-panel specimen-glass flex h-full flex-col justify-between rounded-3xl p-6 text-white lg:absolute lg:inset-0 ${
              activeIndex === 2 ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-white">Bilingual voice &amp; Stage 4 safety gate</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-0.5 font-mono text-[11px] text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Confirmation required
              </span>
            </div>

            <div className="my-4 space-y-4">
              <div className="rounded-2xl border border-white/15 bg-[#08150E] p-4">
                <div className="flex items-center justify-between font-mono text-[10px] text-emerald-200/75">
                  <span>Kanmani locked voice channel</span>
                  <span className="text-amber-300">kn-IN Sapna / Gagan</span>
                </div>
                <p className="mt-2.5 font-kannada text-sm leading-relaxed text-emerald-50">
                  “ಪ್ರಾಥಮಿಕ 4-ಕ್ಯೂಬಿಟ್ ಕ್ವಾಂಟಮ್ ಮಾದರಿಯು ಟೊಮೆಟೊ ಎಲೆಯನ್ನು ಪರಿಶೀಲಿಸಿದೆ. ಹಂತ 4 ಸಿಮ್ಯುಲೇಟೆಡ್
                  ಮಿಶ್ರಣಕ್ಕೆ ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ.”
                </p>
                <svg viewBox="0 0 360 38" className="mt-3 h-8 w-full" aria-hidden="true">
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
                        fill={i % 3 === 0 ? '#fbbf24' : '#6ee7b7'}
                        opacity="0.88"
                      />
                    );
                  })}
                </svg>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 font-mono text-[11px] text-emerald-200">
                {`{"state":"STAGE_3_RETURN_TO_CAMP","voice":"FEMALE","lang":"kn","action":"AWAIT_OPERATOR_CONFIRMATION"}`}
              </div>
            </div>

            <div className="flex items-center justify-between font-mono text-[11px] text-emerald-100/75">
              <span>Local Ollama RAG (gemma3 / qwen2.5)</span>
              <span className="text-amber-200">Zero chemical prescriptions</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
