import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, Atom, Box, Cpu, Mic, ShieldCheck } from 'lucide-react';
import type { LiveKanmaniStats } from './HeroSpatialStack';

gsap.registerPlugin(ScrollTrigger);

interface SpatialBentoGridProps {
  stats: LiveKanmaniStats;
  authenticated: boolean;
}

export const SpatialBentoGrid: React.FC<SpatialBentoGridProps> = ({ stats, authenticated }) => {
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const cards = gsap.utils.toArray<HTMLElement>('.bento-tile');
        gsap.set(cards, { autoAlpha: 0, y: 32, rotateX: 4, transformOrigin: 'center top' });

        ScrollTrigger.batch(cards, {
          start: 'top 86%',
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              rotateX: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform',
            });
          },
        });
      }, gridRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  const dest = (path: string) => (authenticated ? path : '/login');

  return (
    <section id="capabilities" className="mx-auto max-w-7xl px-4 py-24 sm:px-8">
      <div className="mb-12 flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <h2
            className="font-display font-bold tracking-tight text-ink"
            style={{ fontSize: 'var(--type-h2)', lineHeight: 1.08 }}
          >
            Built as one connected robotics and quantum vision system
          </h2>
        </div>
        <Link
          to="/work"
          className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-accent hover:underline"
        >
          Browse all architecture modules <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div ref={gridRef} className="perspective-stage grid grid-cols-1 gap-5 md:grid-cols-6">
        {/* Wide Hero Bento Card */}
        <Link
          to={dest('/kanmani-rover')}
          className="bento-tile field-card group flex flex-col justify-between rounded-3xl p-7 md:col-span-4"
        >
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-tint text-accent">
              <Box className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-elevated px-3 py-1 font-mono text-[11px] font-medium text-ink">
              Live Gazebo Harmonic 8.15
              <ArrowUpRight className="h-3.5 w-3.5 text-accent transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-8 grid items-end gap-6 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <h3 className="font-display text-2xl font-bold tracking-tight text-ink group-hover:text-accent transition-colors">
                Interactive 3D Gazebo rover digital twin
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                Orbit, follow, or inspect the 1:1 Three.js mirror of the farmland world with live
                360° LiDAR point clouds, A* detour paths, dual 4-DOF arm joints, and live RGB
                rover camera streaming.
              </p>
            </div>
            <div className="sm:col-span-5">
              <div className="rounded-2xl border border-border-subtle bg-canvas p-4 font-mono text-xs">
                <div className="flex justify-between text-ink-secondary">
                  <span>Telemetry</span>
                  <span className="font-semibold text-accent">4 Hz WebSocket</span>
                </div>
                <div className="mt-2 flex justify-between text-ink-secondary">
                  <span>Arm joints</span>
                  <span className="font-semibold text-ink">8 live DOF</span>
                </div>
                <div className="mt-2 flex justify-between text-ink-secondary">
                  <span>Cameras</span>
                  <span className="font-semibold text-status-success">Orbit / Follow / Top</span>
                </div>
              </div>
            </div>
          </div>
        </Link>

        {/* Compact Specimen Card */}
        <Link
          to={dest('/predict')}
          className="bento-tile specimen-glass group flex flex-col justify-between rounded-3xl p-7 text-specimen-text transition-transform duration-300 hover:-translate-y-1.5 md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-specimen-elevated text-specimen-accent">
              <Atom className="h-6 w-6" aria-hidden="true" />
            </span>
            <ArrowUpRight className="h-5 w-5 text-specimen-accent transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </div>
          <div className="mt-8">
            <div className="text-xs font-medium text-specimen-accent">Primary 4-qubit VQC</div>
            <div className="mt-1 font-display text-4xl font-bold tabular-nums text-specimen-text">{stats.qAcc}</div>
            <p className="mt-2 text-xs leading-relaxed text-specimen-muted">
              {stats.qParams} trainable parameters outperform PCA-4 LR ({stats.pca4LrAcc}) and PCA-4
              MLP ({stats.pca4MlpAcc}) on n={stats.n} untouched tomato leaves.
            </p>
          </div>
        </Link>

        {/* Leaf Vision Lab */}
        <Link
          to={dest('/predict')}
          className="bento-tile field-card group flex flex-col justify-between rounded-3xl p-6 md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-tint text-accent">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-mono text-[11px] text-ink-secondary">/v1/predict</span>
          </div>
          <div className="mt-6">
            <h3 className="font-display text-lg font-bold text-ink group-hover:text-accent transition-colors">
              Quantum leaf disease lab
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Upload any tomato leaf image or inspect {stats.n} unlabeled PlantVillage test samples
              with dual Quantum and Classical consensus checks.
            </p>
          </div>
        </Link>

        {/* Bilingual Voice */}
        <div className="bento-tile field-card flex flex-col justify-between rounded-3xl p-6 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-elevated text-ink">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-mono text-[11px] font-semibold text-accent">
              EN / <span className="font-kannada">ಕನ್ನಡ</span>
            </span>
          </div>
          <div className="mt-6">
            <h3 className="font-display text-lg font-bold text-ink">
              Locked bilingual voice advisor
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Speak farming or QML questions in Kannada or English backed by local Ollama grounding
              and switchable Female and Male Indian neural voices.
            </p>
          </div>
        </div>

        {/* Safety Interlock */}
        <Link
          to="/about"
          className="bento-tile field-card group flex flex-col justify-between rounded-3xl p-6 md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-tint text-status-success">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-mono text-[11px] text-status-success">Stage 4 gate</span>
          </div>
          <div className="mt-6">
            <h3 className="font-display text-lg font-bold text-ink group-hover:text-accent transition-colors">
              Zero-leakage safety controls
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Explicit confirmation before simulated bio-mixing, blur and blank rejection, and
              honest disclosure of statevector simulation.
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
};
