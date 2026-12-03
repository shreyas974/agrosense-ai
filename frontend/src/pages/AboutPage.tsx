import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useKanmaniStats } from '../hooks/useKanmaniStats';

gsap.registerPlugin(ScrollTrigger);

const TIMELINE_ITEMS = [
  {
    phase: 'Milestone 1',
    title: 'Deduplicated PlantVillage tomato benchmark',
    summary:
      'Collected 1,400 real tomato leaf photographs across four pathology classes, stripped exact SHA-256 and 64-bit dHash near-duplicates before stratified splitting, and sealed n=207 test labels away from inference.',
    outcome: 'Zero train/test leakage verified across all evaluations.',
  },
  {
    phase: 'Milestone 2',
    title: '4-qubit entangled data-re-uploading classifier',
    summary:
      'Designed a 4-layer PennyLane circuit with trainable input scaling and 8 PauliZ / PauliZ⊗PauliZ observables—beating Classical PCA-4 Logistic Regression (96.6%) and PCA-4 MLP (96.1%) on the identical 4-d bottleneck.',
    outcome: '97.1% held-out accuracy using only 84 trainable parameters.',
  },
  {
    phase: 'Milestone 3',
    title: 'Gazebo Harmonic 8.15 physical rover & 3D WebGL twin',
    summary:
      'Built a portable SDF farmland world with 360° GPU LiDAR, A* obstacle replanning around unmapped corridor crates, RGB canopy camera, dual 4-DOF arms, and a 4 Hz WebSocket digital twin in Three.js.',
    outcome: 'Live bidirectional control between browser UI and Gazebo physics.',
  },
  {
    phase: 'Milestone 4',
    title: 'Bilingual Kannada/English voice & human-in-the-loop gate',
    summary:
      'Integrated local Ollama RAG farming guidance with switchable Indian neural voices and a strict Stage 4 operator confirmation lock so no simulated treatment runs without approval.',
    outcome: 'Transparent, auditable agronomic decision support.',
  },
];

export const AboutPage: React.FC = () => {
  const stats = useKanmaniStats();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [selectedMilestone, setSelectedMilestone] = useState(0);

  const numericQAcc = parseFloat(stats.qAcc) || 97.1;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // Parallax visual frames
        gsap.to('.about-parallax-plate', {
          yPercent: -10,
          ease: 'none',
          scrollTrigger: {
            trigger: '.about-split-hero',
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });

        // Animated real metric counters (runs once on enter)
        gsap.utils.toArray<HTMLElement>('.counter-num').forEach((el) => {
          const target = Number(el.dataset.target || '0');
          const decimals = Number(el.dataset.decimals || '0');
          const suffix = el.dataset.suffix || '';
          const obj = { val: 0 };

          gsap.to(obj, {
            val: target,
            duration: 1.35,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
            onUpdate: () => {
              el.textContent = `${obj.val.toFixed(decimals)}${suffix}`;
            },
          });
        });
      }, rootRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [numericQAcc, stats.qParams, stats.n]);

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-4 pt-12 pb-24 sm:px-8">
      {/* Editorial Split-Screen Header */}
      <section className="about-split-hero grid grid-cols-1 items-center gap-12 border-b border-[var(--border-subtle)] pb-16 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h1
            className="font-display font-bold tracking-[-0.03em] text-[var(--text-primary)]"
            style={{ fontSize: 'var(--type-hero)', lineHeight: 1.04 }}
          >
            Scientific discipline over hype in quantum agri-robotics
          </h1>
          <blockquote className="mt-6 border-l-2 border-[var(--accent-primary)] pl-5 font-editorial text-xl italic leading-relaxed text-[var(--text-primary)] sm:text-2xl">
            “A field instrument earns trust when every accuracy claim is reproducible, every
            simulator boundary is stated plainly, and every treatment waits for human judgment.”
          </blockquote>
          <p className="mt-6 max-w-[62ch] text-base leading-relaxed text-[var(--text-secondary)]">
            Kanmani (<span className="font-kannada font-semibold text-[var(--text-primary)]">ಕಣ್ಮಣಿ</span>)
            was engineered to connect real plant pathology datasets, parameter-efficient 4-qubit
            variational quantum circuits, and real-time Gazebo Harmonic rover navigation into one
            transparent workbench—without fabricated sensor numbers or unproven quantum hardware
            claims.
          </p>
        </div>

        {/* Parallax Bespoke Botanical & Quantum Specimen Plate */}
        <div className="lg:col-span-5">
          <div className="about-parallax-plate specimen-glass overflow-hidden rounded-[2rem] p-6 text-[var(--specimen-text)]">
            <div className="flex items-center justify-between font-mono text-[11px] text-[var(--specimen-muted)]">
              <span>Specimen Plate 01 — Tomato Leaf + 4q Lattice</span>
              <span className="text-[var(--specimen-accent)]">v2.2</span>
            </div>
            <svg viewBox="0 0 360 280" className="my-4 w-full" role="img" aria-label="Botanical leaf venation overlaid with 4-qubit entanglement lattice">
              {/* Architectural axes */}
              <line x1="180" y1="16" x2="180" y2="264" stroke="var(--specimen-border)" strokeWidth="1" />
              <line x1="20" y1="140" x2="340" y2="140" stroke="var(--specimen-border)" strokeWidth="1" />
              <circle cx="180" cy="140" r="96" fill="none" stroke="var(--specimen-border)" strokeWidth="1" strokeDasharray="4 4" />
              <circle cx="180" cy="140" r="62" fill="none" stroke="var(--specimen-border)" strokeWidth="1.2" />
              {/* Stylized botanical leaf silhouette */}
              <path
                d="M 180 42 C 236 74, 248 158, 180 236 C 112 158, 124 74, 180 42 Z"
                fill="var(--status-success)"
                fillOpacity="0.28"
                stroke="var(--specimen-accent)"
                strokeWidth="1.8"
              />
              {/* Leaf venation */}
              <path d="M 180 62 L 180 220" stroke="var(--specimen-accent)" strokeOpacity="0.7" strokeWidth="1.3" />
              <path d="M 180 105 L 214 88 M 180 105 L 146 88" stroke="var(--specimen-accent)" strokeOpacity="0.7" strokeWidth="1" />
              <path d="M 180 145 L 222 128 M 180 145 L 138 128" stroke="var(--specimen-accent)" strokeOpacity="0.7" strokeWidth="1" />
              <path d="M 180 185 L 210 172 M 180 185 L 150 172" stroke="var(--specimen-accent)" strokeOpacity="0.7" strokeWidth="1" />
              {/* 4-qubit entanglement diamond */}
              <polygon points="180,58 262,140 180,222 98,140" fill="none" stroke="var(--specimen-highlight)" strokeWidth="1.6" />
              {[
                { x: 180, y: 58, label: 'q0' },
                { x: 262, y: 140, label: 'q1' },
                { x: 180, y: 222, label: 'q2' },
                { x: 98, y: 140, label: 'q3' },
              ].map((q) => (
                <g key={q.label}>
                  <circle cx={q.x} cy={q.y} r="11" fill="var(--specimen-bg)" stroke="var(--specimen-highlight)" strokeWidth="1.8" />
                  <text x={q.x - 7} y={q.y + 3.5} fill="var(--specimen-highlight)" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    {q.label}
                  </text>
                </g>
              ))}
            </svg>
            <p className="font-mono text-[11px] text-[var(--specimen-muted)]">
              PennyLane <code>default.qubit</code> statevector evaluation — 4 single-qubit PauliZ +
              4 ring correlation PauliZ⊗PauliZ observables.
            </p>
          </div>
        </div>
      </section>

      {/* Animated Real Measured Metrics Strip */}
      <section className="py-16">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { target: numericQAcc, decimals: 1, suffix: '%', label: 'Held-out 4q VQC accuracy' },
            { target: stats.qParams, decimals: 0, suffix: '', label: 'Trainable quantum params' },
            { target: stats.n, decimals: 0, suffix: '', label: 'Untouched test leaf images' },
            { target: 8, decimals: 0, suffix: ' DOF', label: 'Live Gazebo rover arm joints' },
          ].map((m) => (
            <div key={m.label} className="field-card rounded-3xl p-6">
              <div
                className="counter-num font-display text-3xl font-bold tabular-nums text-[var(--accent-primary)] sm:text-4xl"
                data-target={m.target}
                data-decimals={m.decimals}
                data-suffix={m.suffix}
              >
                {m.target.toFixed(m.decimals)}
                {m.suffix}
              </div>
              <div className="mt-2 text-xs font-medium text-[var(--text-secondary)]">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Milestone Timeline */}
      <section className="border-t border-[var(--border-subtle)] pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              className="font-display font-bold tracking-tight text-[var(--text-primary)]"
              style={{ fontSize: 'var(--type-h2)', lineHeight: 1.08 }}
            >
              Engineering milestones
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Select any stage to inspect the architectural choices and verified outcomes.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Collaborate with the lab <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5" role="tablist" aria-label="Research milestones">
            {TIMELINE_ITEMS.map((item, idx) => {
              const active = selectedMilestone === idx;
              return (
                <button
                  key={item.phase}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedMilestone(idx)}
                  className={`w-full rounded-2xl border px-5 py-4 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="font-mono text-[11px] font-semibold text-[var(--accent-primary)]">{item.phase}</div>
                  <div className="mt-0.5 font-display text-base font-bold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-sm lg:col-span-7">
            <div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                <div
                  className="h-full origin-left rounded-full bg-[var(--accent-primary)] transition-transform duration-500"
                  style={{ transform: `scaleX(${(selectedMilestone + 1) / TIMELINE_ITEMS.length})` }}
                />
              </div>
              <div className="mt-6 font-mono text-xs font-semibold text-[var(--accent-primary)]">
                {TIMELINE_ITEMS[selectedMilestone].phase} of {TIMELINE_ITEMS.length}
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-[var(--text-primary)]">
                {TIMELINE_ITEMS[selectedMilestone].title}
              </h3>
              <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-[var(--text-secondary)]">
                {TIMELINE_ITEMS[selectedMilestone].summary}
              </p>
            </div>

            <div className="mt-8 flex items-center gap-2.5 rounded-2xl border border-[var(--status-success)]/25 bg-[var(--accent-tint)] px-4 py-3 text-sm font-medium text-[var(--status-success)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{TIMELINE_ITEMS[selectedMilestone].outcome}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

