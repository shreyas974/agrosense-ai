import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ArrowUpRight, Atom, Box, Compass, Mic, ShieldCheck, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useKanmaniStats } from '../hooks/useKanmaniStats';

gsap.registerPlugin(Flip);

type Category = 'all' | 'quantum' | 'robotics' | 'voice';

interface WorkModule {
  id: string;
  category: Exclude<Category, 'all'>;
  categoryLabel: string;
  title: string;
  summary: string;
  metric: string;
  metricLabel: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
  visual: 'circuit' | 'twin' | 'lidar' | 'dataset' | 'voice' | 'safety';
}

const FILTERS: Array<{ id: Category; label: string }> = [
  { id: 'all', label: 'All systems' },
  { id: 'quantum', label: 'Quantum ML' },
  { id: 'robotics', label: 'Gazebo Robotics' },
  { id: 'voice', label: 'Voice & Safety' },
];

const ModuleSchematicSvg: React.FC<{ kind: WorkModule['visual'] }> = ({ kind }) => {
  if (kind === 'circuit') {
    return (
      <svg viewBox="0 0 280 110" className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]" aria-hidden="true">
        {[18, 42, 66, 90].map((y, idx) => (
          <g key={y}>
            <line x1="12" y1={y} x2="268" y2={y} stroke="var(--specimen-border)" strokeWidth="1.4" />
            <rect x="40" y={y - 8} width="42" height="16" rx="4" fill="var(--specimen-elevated)" stroke="var(--specimen-accent)" strokeWidth="1" />
            <rect x="122" y={y - 8} width="42" height="16" rx="4" fill="var(--specimen-elevated)" stroke="var(--specimen-accent)" strokeWidth="1" />
            <line x1="100" y1={y} x2="100" y2={18 + ((idx + 1) % 4) * 24} stroke="var(--specimen-highlight)" strokeWidth="1.2" />
            <circle cx="100" cy={y} r="3" fill="var(--specimen-highlight)" />
            <rect x="206" y={y - 8} width="50" height="16" rx="4" fill="var(--specimen-elevated)" stroke="var(--specimen-accent)" strokeWidth="1" />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === 'twin') {
    return (
      <svg viewBox="0 0 280 110" className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]" aria-hidden="true">
        <polygon points="140,12 248,54 140,98 32,54" fill="var(--specimen-elevated)" stroke="var(--specimen-accent)" strokeWidth="1.2" />
        <line x1="86" y1="33" x2="194" y2="76" stroke="var(--specimen-border)" strokeWidth="1" />
        <line x1="194" y1="33" x2="86" y2="76" stroke="var(--specimen-border)" strokeWidth="1" />
        <rect x="122" y="42" width="36" height="22" rx="5" fill="var(--specimen-text)" stroke="var(--specimen-accent)" strokeWidth="2" />
        <circle cx="140" cy="53" r="18" fill="none" stroke="var(--specimen-highlight)" strokeDasharray="3 3" strokeWidth="1.3" />
      </svg>
    );
  }
  if (kind === 'lidar') {
    return (
      <svg viewBox="0 0 280 110" className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]" aria-hidden="true">
        {[18, 34, 50].map((r) => (
          <circle key={r} cx="72" cy="55" r={r} fill="none" stroke="var(--specimen-border)" strokeWidth="1" />
        ))}
        <circle cx="72" cy="55" r="5" fill="var(--specimen-accent)" />
        <rect x="136" y="44" width="22" height="22" rx="3" fill="var(--status-warning)" stroke="var(--specimen-highlight)" strokeWidth="1.4" />
        <path d="M 72 55 Q 112 20, 166 28 T 248 54" fill="none" stroke="var(--specimen-highlight)" strokeWidth="2.2" strokeDasharray="5 4" />
        <circle cx="248" cy="54" r="6" fill="var(--specimen-accent)" />
      </svg>
    );
  }
  if (kind === 'dataset') {
    return (
      <svg viewBox="0 0 280 110" className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]" aria-hidden="true">
        {[
          { x: 24, h: 72, fill: 'var(--specimen-accent)' },
          { x: 88, h: 68, fill: 'var(--status-success)' },
          { x: 152, h: 64, fill: 'var(--specimen-highlight)' },
          { x: 216, h: 72, fill: 'var(--specimen-accent)' },
        ].map((bar, i) => (
          <rect key={i} x={bar.x} y={96 - bar.h} width="38" height={bar.h} rx="6" fill={bar.fill} opacity="0.88" />
        ))}
        <line x1="14" y1="96" x2="266" y2="96" stroke="var(--specimen-border)" strokeWidth="1.4" />
      </svg>
    );
  }
  if (kind === 'voice') {
    return (
      <svg viewBox="0 0 280 110" className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => {
          const h = 14 + Math.abs(Math.sin(i * 0.6) * 58);
          return (
            <rect
              key={i}
              x={16 + i * 10.5}
              y={(110 - h) / 2}
              width="6"
              height={h}
              rx="3"
              fill={i % 4 === 0 ? 'var(--specimen-highlight)' : 'var(--specimen-accent)'}
              opacity="0.88"
            />
          );
        })}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 110" className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]" aria-hidden="true">
      <rect x="44" y="22" width="192" height="66" rx="14" fill="var(--specimen-elevated)" stroke="var(--specimen-accent)" strokeWidth="1.4" />
      <path d="M 116 55 L 132 70 L 166 38" fill="none" stroke="var(--specimen-highlight)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const WorkPage: React.FC = () => {
  const { user } = useAuth();
  const stats = useKanmaniStats();
  const [filter, setFilter] = useState<Category>('all');
  const gridRef = useRef<HTMLDivElement | null>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const modules: WorkModule[] = [
    {
      id: 'quantum-vqc',
      category: 'quantum',
      categoryLabel: 'Quantum ML',
      title: '4-qubit entangled data-re-uploading VQC',
      summary:
        'Primary tomato pathology classifier combining four RY/RZ + cyclic CNOT layers and 8 PauliZ / PauliZ⊗PauliZ observables over train-fitted PCA(4) embeddings.',
      metric: stats.qAcc,
      metricLabel: `${stats.qParams} trainable params`,
      route: '/predict',
      icon: Atom,
      visual: 'circuit',
    },
    {
      id: 'gazebo-twin',
      category: 'robotics',
      categoryLabel: 'Gazebo Robotics',
      title: 'Gazebo Harmonic 8.15 3D WebGL digital twin',
      summary:
        '1:1 Three.js farmland replica synced at 4 Hz via WebSockets with live rover pose, dual 4-DOF arm joint articulation, and floating RGB camera PiP.',
      metric: '4 Hz',
      metricLabel: '8 live Gazebo arm joints',
      route: '/kanmani-rover',
      icon: Box,
      visual: 'twin',
    },
    {
      id: 'lidar-astar',
      category: 'robotics',
      categoryLabel: 'Gazebo Robotics',
      title: '360° GPU LiDAR and dynamic A* replanner',
      summary:
        'Real-time 360-ray range scanning detects unmapped obstacles such as the corridor crate at (-6 m, -3 m) and recomputes collision-free trajectories.',
      metric: '360°',
      metricLabel: 'Live obstacle avoidance',
      route: '/kanmani-rover',
      icon: Compass,
      visual: 'lidar',
    },
    {
      id: 'plantvillage-bench',
      category: 'quantum',
      categoryLabel: 'Quantum ML',
      title: 'Zero-leakage PlantVillage benchmark pipeline',
      summary:
        '64-bit dHash and SHA-256 deduplication removes near-duplicates before stratified splitting, keeping evaluation labels isolated from inference endpoints.',
      metric: `n=${stats.n}`,
      metricLabel: 'Untouched held-out test',
      route: '/about',
      icon: Layers,
      visual: 'dataset',
    },
    {
      id: 'bilingual-voice',
      category: 'voice',
      categoryLabel: 'Voice & Safety',
      title: 'Locked Kannada and English voice advisor',
      summary:
        'Local Ollama farming brain (gemma3 / qwen2.5) paired with Indian neural speech synthesis (Sapna, Gagan, Neerja, Prabhat) and clean single-language responses.',
      metric: 'EN / KN',
      metricLabel: 'Female & Male neural voices',
      route: '/kanmani-rover',
      icon: Mic,
      visual: 'voice',
    },
    {
      id: 'safety-interlock',
      category: 'voice',
      categoryLabel: 'Voice & Safety',
      title: 'Stage 4 bio-synthesis confirmation gate',
      summary:
        'Rover halts at Base Camp until an operator reviews Quantum vs. Classical consensus and explicitly confirms simulated inert mixing.',
      metric: '100%',
      metricLabel: 'Human-in-the-loop gate',
      route: '/quantum-defense',
      icon: ShieldCheck,
      visual: 'safety',
    },
  ];

  const visibleModules =
    filter === 'all' ? modules : modules.filter((m) => m.category === filter);

  const handleFilterChange = (next: Category) => {
    if (next === filter) return;
    if (gridRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      flipStateRef.current = Flip.getState(gridRef.current.querySelectorAll('.work-flip-card'));
    }
    setFilter(next);
  };

  useLayoutEffect(() => {
    const state = flipStateRef.current;
    if (!state || !gridRef.current) return;
    flipStateRef.current = null;

    const ctx = gsap.context(() => {
      Flip.from(state, {
        duration: 0.58,
        ease: 'expo.inOut',
        stagger: 0.04,
        absolute: true,
        scale: true,
        onEnter: (elements) =>
          gsap.fromTo(elements, { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 0.42, ease: 'power3.out' }),
        onLeave: (elements) =>
          gsap.to(elements, { autoAlpha: 0, scale: 0.94, duration: 0.25, ease: 'power2.in' }),
      });
    }, gridRef);

    return () => ctx.revert();
  }, [filter]);

  // Initial staggered card entrance on mount
  useEffect(() => {
    if (!gridRef.current) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.from('.work-flip-card', {
          y: 26,
          autoAlpha: 0,
          duration: 0.65,
          stagger: 0.07,
          ease: 'power3.out',
          clearProps: 'transform',
        });
      }, gridRef);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  const resolveRoute = (path: string) => {
    if (path === '/about' || path === '/contact' || path === '/') return path;
    return user ? path : '/login';
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-24 sm:px-8">
      {/* Header & Filter Bar */}
      <header className="flex flex-col justify-between gap-6 border-b border-[var(--border-subtle)] pb-10 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <h1
            className="font-display font-bold tracking-[-0.03em] text-[var(--text-primary)]"
            style={{ fontSize: 'var(--type-hero)', lineHeight: 1.04 }}
          >
            Engineering modules built for verified field autonomy
          </h1>
          <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-[var(--text-secondary)]">
            Every subsystem below is live in this repository—filter by discipline to inspect the
            quantum circuits, Gazebo Harmonic robotics stack, and bilingual operator safety controls.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter modules by discipline"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-sm"
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleFilterChange(item.id)}
                className={`rounded-xl px-4 py-2 font-display text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Filterable GSAP Flip Grid */}
      <div ref={gridRef} className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <article
              key={mod.id}
              data-flip-id={mod.id}
              className="work-flip-card field-card group flex flex-col justify-between overflow-hidden rounded-3xl p-6"
            >
              <div>
                {/* Bespoke SVG Preview Frame */}
                <div className="specimen-glass overflow-hidden rounded-2xl p-3">
                  <ModuleSchematicSvg kind={mod.visual} />
                </div>

                <div className="mt-5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-tint)] px-3 py-1 font-display text-[11px] font-semibold text-[var(--accent-primary)]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {mod.categoryLabel}
                  </span>
                  <span className="font-mono text-xs font-bold text-[var(--text-primary)]">{mod.metric}</span>
                </div>

                <h2 className="mt-3.5 font-display text-xl font-bold tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                  {mod.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {mod.summary}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">{mod.metricLabel}</span>
                <Link
                  to={resolveRoute(mod.route)}
                  className="inline-flex items-center gap-1 font-display text-xs font-bold text-[var(--accent-primary)] hover:underline"
                >
                  Open workspace <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

