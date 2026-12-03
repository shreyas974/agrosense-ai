import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Atom,
  Cpu,
  Droplets,
  Layers,
  ScanLine,
  ShieldCheck,
  Sprout,
  Tractor,
} from 'lucide-react';
import { useAgro } from '../context/AgroContext';

export const LandingPage: React.FC = () => {
  const { openAssistant } = useAgro();

  return (
    <div className="min-h-screen bg-[#070D09] text-white">
      {/* FULL-BLEED AERIAL HERO */}
      <section className="relative min-h-screen flex flex-col justify-between overflow-hidden pt-28 pb-12 px-4 sm:px-8">
        <img
          src="/assets/hero-farmland.jpg"
          alt="Aerial precision agriculture fields under golden morning mist"
          className="absolute inset-0 h-full w-full object-cover scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070D09]/70 via-[#0A140D]/55 to-[#070D09]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070D09]/80 via-transparent to-[#070D09]/40" />

        <div className="relative z-10 mx-auto my-auto w-full max-w-7xl">
          <div className="max-w-3xl rounded-3xl border border-white/15 bg-[#0D1811]/55 p-7 sm:p-10 backdrop-blur-md shadow-glass">
            <div className="inline-flex items-center gap-2 rounded-full border border-lime-400/30 bg-lime-400/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-lime-300">
              <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
              Precision Agritech Operating System
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-6xl leading-[1.06]">
              Autonomous Field Intelligence for{' '}
              <span className="bg-gradient-to-r from-lime-300 via-emerald-300 to-lime-400 bg-clip-text text-transparent">
                Higher Yields
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-white/80">
              Monitor satellite crop stress polygons, automate drip irrigation valves, inspect
              greenhouse microclimates, and run live AgroSense AI diagnostics across crop suitability,
              leaf pathology, soil NPK, and yield forecasting.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/dashboard"
                className="group inline-flex items-center gap-3 rounded-full bg-lime-400 pl-6 pr-2 py-2 text-sm sm:text-base font-bold text-[#0A100C] shadow-lg transition-all hover:bg-lime-300"
              >
                <span>Explore Dashboard</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A100C] text-lime-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>

              <button
                type="button"
                onClick={() => openAssistant(false)}
                className="group inline-flex items-center gap-3 rounded-full border border-white/25 bg-white/10 pl-6 pr-2 py-2 text-sm sm:text-base font-semibold text-white backdrop-blur-md transition-all hover:bg-white/20"
              >
                <span>Talk to Kisan AI</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0A100C] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </button>

              <Link
                to="/quantum-defense"
                className="group inline-flex items-center gap-3 rounded-full border border-cyan-400/40 bg-cyan-500/15 pl-5 pr-2 py-2 text-sm sm:text-base font-semibold text-cyan-200 backdrop-blur-md transition-all hover:bg-cyan-500/25"
              >
                <Atom className="h-4 w-4 text-cyan-300" />
                <span>Quantum Crop Defense</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-400 text-slate-950 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>

          {/* IMPACT METRICS STRIP */}
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                value: '+28.4%',
                label: 'Simulated Yield Target',
                detail: 'SIMULATED scenario projection across 242 ha fixture grid',
                icon: Sprout,
              },
              {
                value: '34%',
                label: 'Simulated Water Target',
                detail: 'SIMULATED pulse drip scheduling against mock kPa thresholds',
                icon: Droplets,
              },
              {
                value: 'Fixture',
                label: 'Deterministic ML Mode',
                detail: 'Experimental local & mock diagnostic suite (no live sensor claim)',
                icon: ShieldCheck,
              },
            ].map((metric) => {
              const Icon = metric.icon;
              return (
                <div
                  key={metric.label}
                  className="rounded-2xl border border-emerald-400/20 bg-[#0F2417]/80 p-5 backdrop-blur-md shadow-glass"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
                      {metric.label}
                    </span>
                    <Icon className="h-5 w-5 text-lime-400" />
                  </div>
                  <div className="mt-2 text-3xl sm:text-4xl font-extrabold tabular-nums text-white">
                    {metric.value}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/70">{metric.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SOLUTIONS & FIELD INTELLIGENCE */}
      <section id="solutions" className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <div id="field-intelligence" className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-lime-400">
              Unified Command Stack
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">
              Three Workspaces. One Live Agronomic Brain.
            </h2>
          </div>
          <Link
            to="/operations"
            className="inline-flex items-center gap-2 text-sm font-semibold text-lime-300 hover:text-lime-200"
          >
            Open Warm Sand Greenhouse View <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <Link
            to="/dashboard"
            className="group glass-panel rounded-3xl p-6 transition-all hover:border-lime-400/40 hover:-translate-y-1"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-400/15 text-lime-400">
              <Layers className="h-6 w-6" />
            </div>
            <h3 className="mt-5 text-xl font-bold group-hover:text-lime-300 transition-colors">
              Spatial Precision Field Map
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              Inspect Fields 1–6 over high-res satellite imagery with live Crop Stress Index gradients,
              soil moisture tension (kPa), and one-click irrigation valves.
            </p>
          </Link>

          <Link
            to="/operations"
            className="group glass-panel rounded-3xl p-6 transition-all hover:border-emerald-400/40 hover:-translate-y-1"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-400">
              <Tractor className="h-6 w-6" />
            </div>
            <h3 className="mt-5 text-xl font-bold group-hover:text-emerald-300 transition-colors">
              Greenhouse Bento Operations
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              Switch seamlessly to the Warm Sand Greenhouse Operations mode with interactive plot
              markers, 86% harvest radial gauge, and resource consumption charts.
            </p>
          </Link>

          <Link
            to="/predict"
            id="ai-models"
            className="group glass-panel rounded-3xl p-6 transition-all hover:border-lime-400/40 hover:-translate-y-1"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
              <Cpu className="h-6 w-6" />
            </div>
            <h3 className="mt-5 text-xl font-bold group-hover:text-lime-300 transition-colors">
              Live AgroSense AI Suite
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              Run real-time ML inference for Crop Suitability, Leaf Disease Vision Diagnostics,
              Soil NPK Health Scoring, and Seasonal Yield Forecasting.
            </p>
          </Link>
        </div>

        <div
          id="insights"
          className="mt-10 glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-lime-400 text-[#0A100C]">
              <ScanLine className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold">Instant Leaf Pathology & NPK Diagnostics</h4>
              <p className="mt-1 text-sm text-white/70">
                Upload drone or smartphone leaf imagery directly in the browser—backed by our Express
                inference API with automatic local fallback so every widget stays live.
              </p>
            </div>
          </div>
          <Link
            to="/predict"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0A100C] hover:bg-lime-300 transition-colors"
          >
            <Activity className="h-4 w-4" />
            Open AI Suite
          </Link>
        </div>
      </section>
    </div>
  );
};
