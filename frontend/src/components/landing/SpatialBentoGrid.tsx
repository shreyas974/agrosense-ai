import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  Atom,
  Box,
  Cpu,
  Mic,
  Radio,
  ShieldCheck,
} from 'lucide-react';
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
        gsap.set(cards, { autoAlpha: 0, y: 36, rotateX: 6, transformOrigin: 'center top' });

        ScrollTrigger.batch(cards, {
          start: 'top 86%',
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              rotateX: 0,
              duration: 0.72,
              stagger: 0.085,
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
    <section id="ai-models" className="mx-auto max-w-7xl px-4 py-24 sm:px-8">
      <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
            Interactive Spatial Bento
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Engineered for Precision, Honesty, and 120fps Fluidity
          </h2>
        </div>
        <Link
          to={dest('/kanmani-rover')}
          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-lime-300 hover:text-lime-200"
        >
          Open Live Command Center <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      <div ref={gridRef} className="perspective-stage grid grid-cols-1 gap-5 md:grid-cols-6">
        {/* Tile 1 (Wide): Live 3D Gazebo Digital Twin */}
        <Link
          to={dest('/kanmani-rover')}
          className="bento-tile spatial-bento-card group flex flex-col justify-between overflow-hidden rounded-3xl p-7 md:col-span-4"
        >
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-lime-400/35 bg-lime-400/15 text-lime-300">
              <Box className="h-6 w-6" />
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 font-mono text-[10px] font-bold text-lime-300">
              LIVE GAZEBO HARMONIC 8.15 <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>

          <div className="mt-8 grid items-end gap-6 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <h3 className="text-2xl font-extrabold tracking-tight text-white group-hover:text-lime-300 transition-colors">
                Interactive 3D Gazebo Rover Digital Twin
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                Orbit, follow, or inspect the 1:1 Three.js mirror of your live Gazebo agricultural
                world—streaming real-time 360° LiDAR point clouds, A* detour paths, dual 4-DOF arm
                joints, and live RGB camera frames over WebSockets.
              </p>
            </div>
            <div className="sm:col-span-5">
              <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5 font-mono text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>Telemetry Stream</span>
                  <span className="text-lime-300">4 Hz WS</span>
                </div>
                <div className="mt-2 flex justify-between text-slate-400">
                  <span>Arm Articulation</span>
                  <span className="text-cyan-300">8 Live Joints</span>
                </div>
                <div className="mt-2 flex justify-between text-slate-400">
                  <span>Camera Modes</span>
                  <span className="text-white">Orbit · Follow · Top</span>
                </div>
              </div>
            </div>
          </div>
        </Link>

        {/* Tile 2 (Tall/Compact): Quantum Parameter Efficiency */}
        <Link
          to={dest('/predict')}
          className="bento-tile spatial-bento-card group flex flex-col justify-between rounded-3xl p-7 md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-400/15 text-cyan-300">
              <Atom className="h-6 w-6" />
            </span>
            <ArrowUpRight className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-300" />
          </div>
          <div className="mt-8">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Primary 4-Qubit VQC
            </div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums text-white">{stats.qAcc}</div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Only <strong className="text-cyan-200">{stats.qParams} parameters</strong> across 4
              entangled layers outperform PCA-4 LR ({stats.pca4LrAcc}) and PCA-4 MLP (
              {stats.pca4MlpAcc}) on identical n={stats.n} held-out tomato leaves.
            </p>
          </div>
        </Link>

        {/* Tile 3: Quantum Disease Vision Lab */}
        <Link
          to={dest('/predict')}
          className="bento-tile spatial-bento-card group flex flex-col justify-between rounded-3xl p-6 md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
              <Cpu className="h-5 w-5" />
            </span>
            <span className="font-mono text-[10px] text-slate-400">POST /v1/predict</span>
          </div>
          <div className="mt-6">
            <h3 className="text-lg font-bold text-white group-hover:text-emerald-300 transition-colors">
              Quantum Leaf Disease Lab
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Upload any leaf photo or select from {stats.n} unlabeled held-out PlantVillage samples
              for dual Quantum VQC + Classical ResNet18 consensus checks.
            </p>
          </div>
        </Link>

        {/* Tile 4: Bilingual Kannada / English Voice */}
        <div className="bento-tile spatial-bento-card flex flex-col justify-between rounded-3xl p-6 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-lime-400/30 bg-lime-400/15 text-lime-300">
              <Mic className="h-5 w-5" />
            </span>
            <span className="font-mono text-[10px] text-lime-300">EN / <span className="font-kannada">ಕನ್ನಡ</span></span>
          </div>
          <div className="mt-6">
            <h3 className="text-lg font-bold text-white">Locked Bilingual Voice Brain</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Speak farming or QML questions in Kannada or English with local Ollama grounding and
              switchable Female / Male Indian neural voices.
            </p>
          </div>
        </div>

        {/* Tile 5: Safety & Scientific Honesty */}
        <Link
          to={dest('/quantum-defense')}
          className="bento-tile spatial-bento-card group flex flex-col justify-between rounded-3xl p-6 md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-400/15 text-cyan-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-200">
              <Radio className="h-3 w-3" /> Stage 4 Gate
            </span>
          </div>
          <div className="mt-6">
            <h3 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
              Zero-Leakage Safety Interlock
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Explicit operator confirmation gate before simulated bio-mixing, blur/blank image
              rejection, and full transparency on statevector simulation.
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
};
