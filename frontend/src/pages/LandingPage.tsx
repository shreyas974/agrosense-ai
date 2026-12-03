import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  Activity,
  ArrowDown,
  ArrowUpRight,
  Atom,
  Radio,
  Sprout,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { HeroSpatialStack, type LiveKanmaniStats } from '../components/landing/HeroSpatialStack';
import { ScrollShowcasePinned } from '../components/landing/ScrollShowcasePinned';
import { SpatialBentoGrid } from '../components/landing/SpatialBentoGrid';

gsap.registerPlugin(ScrollTrigger);

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

const HERO_LINE_1 = ['4-Qubit', 'Quantum', 'Vision'];
const HERO_LINE_2 = ['Meets', 'Autonomous', 'Gazebo', 'Robotics.'];

const DEFAULT_STATS: LiveKanmaniStats = {
  qAcc: '97.1%',
  cAcc: '97.1%',
  pca4LrAcc: '96.6%',
  pca4MlpAcc: '96.1%',
  n: 207,
  qParams: 84,
  qDepth: 24,
  qGates: 48,
  qLatencyMs: '15.3',
};

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [stats, setStats] = useState<LiveKanmaniStats>(DEFAULT_STATS);

  useEffect(() => {
    fetch(`${API_BASE}/v1/training-metrics`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!m) return;
        const qa = m.quantum?.selectedModel?.test?.accuracy;
        const ca = m.classical?.fullCnnLr?.test?.accuracy;
        const lr = m.classical?.pca4Logistic?.test?.accuracy;
        const mlp = m.classical?.pca4Mlp?.test?.accuracy;
        const n = m.dataset?.totals?.test;
        const specs = m.quantum?.circuitSpecs;
        const lat = m.quantum?.selectedModel?.circuitLatency?.meanMs;
        if (typeof qa === 'number' && typeof ca === 'number') {
          setStats({
            qAcc: `${(qa * 100).toFixed(1)}%`,
            cAcc: `${(ca * 100).toFixed(1)}%`,
            pca4LrAcc: typeof lr === 'number' ? `${(lr * 100).toFixed(1)}%` : DEFAULT_STATS.pca4LrAcc,
            pca4MlpAcc: typeof mlp === 'number' ? `${(mlp * 100).toFixed(1)}%` : DEFAULT_STATS.pca4MlpAcc,
            n: typeof n === 'number' ? n : DEFAULT_STATS.n,
            qParams:
              (specs?.trainableQuantumParams ?? 48) + (specs?.trainableReadoutParams ?? 36),
            qDepth: specs?.circuitDepth ?? DEFAULT_STATS.qDepth,
            qGates: specs?.numGates ?? DEFAULT_STATS.qGates,
            qLatencyMs: typeof lat === 'number' ? lat.toFixed(1) : DEFAULT_STATS.qLatencyMs,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    let lenis: Lenis | null = null;
    let tickerUpdate: ((time: number) => void) | null = null;
    const anchorCleanups: Array<() => void> = [];

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Canonical Lenis + GSAP single-loop sync (never run a second rAF loop)
      lenis = new Lenis({
        duration: 1.15,
        smoothWheel: true,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
      lenis.on('scroll', ScrollTrigger.update);
      tickerUpdate = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(tickerUpdate);
      gsap.ticker.lagSmoothing(0);

      // Route in-page anchor links through Lenis so smooth scroll never fights native jumps
      document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((anchor) => {
        const handler = (e: MouseEvent) => {
          const href = anchor.getAttribute('href');
          if (!href || href.length <= 1) return;
          const target = document.querySelector(href);
          if (target && lenis) {
            e.preventDefault();
            lenis.scrollTo(target as HTMLElement, { offset: -84 });
          }
        };
        anchor.addEventListener('click', handler);
        anchorCleanups.push(() => anchor.removeEventListener('click', handler));
      });

      const ctx = gsap.context(() => {
        // Master Hero Entrance Timeline (masked word-by-word kinetic reveal)
        const heroTl = gsap.timeline({
          defaults: { ease: 'power4.out' },
          delay: 0.08,
        });

        heroTl
          .from('.hero-badge', { y: 16, autoAlpha: 0, duration: 0.55 })
          .from(
            '.hero-word',
            {
              yPercent: 118,
              autoAlpha: 0,
              duration: 0.82,
              stagger: 0.055,
              ease: 'power4.out',
            },
            '-=0.3'
          )
          .from('.hero-copy', { y: 20, autoAlpha: 0, duration: 0.65, ease: 'power3.out' }, '-=0.42')
          .from(
            '.hero-cta',
            { y: 18, autoAlpha: 0, scale: 0.96, duration: 0.55, stagger: 0.08, ease: 'back.out(1.4)' },
            '-=0.4'
          )
          .from(
            '.hero-stack-card',
            { y: 28, autoAlpha: 0, duration: 0.75, stagger: 0.1, ease: 'power3.out' },
            '-=0.55'
          );

        // Top GPU-only scroll progress bar (scaleX transform)
        if (progressRef.current) {
          gsap.fromTo(
            progressRef.current,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: 'bottom bottom',
                scrub: true,
              },
            }
          );
        }

        // Subtle background contour parallax (transform yPercent only)
        gsap.to('.hero-topo-layer', {
          yPercent: 16,
          ease: 'none',
          scrollTrigger: {
            trigger: '.hero-section',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }, rootRef);

      if (document.fonts && document.fonts.ready) {
        void document.fonts.ready.then(() => {
          ScrollTrigger.refresh();
          lenis?.resize();
        });
      }

      return () => {
        anchorCleanups.forEach((fn) => fn());
        anchorCleanups.length = 0;
        if (tickerUpdate) {
          gsap.ticker.remove(tickerUpdate);
          tickerUpdate = null;
        }
        lenis?.destroy();
        lenis = null;
        ctx.revert();
      };
    });

    return () => {
      mm.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="relative min-h-screen overflow-x-clip bg-[#060C09] text-white">
      {/* GPU Scroll Progress Hairline */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-gradient-to-r from-cyan-400 via-lime-400 to-emerald-400"
        style={{ transform: 'scaleX(0)' }}
      />

      {/* Self-Contained Ambient Topographic & Gradient Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 18% 12%, rgba(20, 83, 45, 0.42), transparent 60%), radial-gradient(ellipse 55% 45% at 84% 22%, rgba(8, 145, 178, 0.24), transparent 58%), radial-gradient(ellipse 65% 45% at 50% 90%, rgba(16, 185, 129, 0.14), transparent 65%), #060C09',
          }}
        />
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="hero-topo-layer absolute inset-0 h-full w-full opacity-[0.16]"
        >
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M -80 ${120 + i * 115} C 320 ${40 + i * 105}, 640 ${220 + i * 110}, 1020 ${90 + i * 115} S 1380 ${190 + i * 110}, 1520 ${130 + i * 115}`}
              fill="none"
              stroke={i % 2 === 0 ? '#22d3ee' : '#84cc16'}
              strokeWidth="1"
              strokeOpacity="0.45"
            />
          ))}
        </svg>
      </div>

      {/* SECTION 1: KINETIC HERO + WEIGHTLESS 3D GLASS STACK */}
      <section className="hero-section relative mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-4 pt-28 pb-16 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left: Kinetic Word-by-Word Masked Typography */}
          <div className="lg:col-span-6">
            <div className="hero-badge inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-200">
              <Atom className="h-3.5 w-3.5 text-cyan-300" />
              Kanmani <span className="font-kannada text-lime-300">ಕಣ್ಮಣಿ</span> · Quantum Agri-Robotics
            </div>

            <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl xl:text-[3.75rem]">
              <span className="block">
                {HERO_LINE_1.map((word) => (
                  <span key={word} className="mr-[0.28em] inline-block overflow-hidden align-bottom pb-1">
                    <span className="hero-word inline-block bg-gradient-to-r from-cyan-300 via-lime-300 to-emerald-300 bg-clip-text text-transparent">
                      {word}
                    </span>
                  </span>
                ))}
              </span>
              <span className="block">
                {HERO_LINE_2.map((word) => (
                  <span key={word} className="mr-[0.28em] inline-block overflow-hidden align-bottom pb-1">
                    <span className="hero-word inline-block text-white">{word}</span>
                  </span>
                ))}
              </span>
            </h1>

            <p className="hero-copy mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Primary 4-qubit PennyLane Entangled Data-Re-Uploading classification ({stats.qAcc} on
              n={stats.n} deduplicated PlantVillage leaves with only {stats.qParams} trainable
              parameters), live-linked to a 3D Gazebo Harmonic rover with 360° LiDAR and locked
              Kannada/English voice intelligence.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/kanmani-rover' : '/login'}
                className="hero-cta group inline-flex items-center gap-3 rounded-full bg-lime-400 py-2 pl-6 pr-2 text-sm font-extrabold text-[#07100B] transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <span>Launch 3D Gazebo Twin</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#07100B] text-lime-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>

              <Link
                to={user ? '/predict' : '/login'}
                className="hero-cta group inline-flex items-center gap-2.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-5 py-3 text-sm font-bold text-cyan-200 backdrop-blur-md transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Atom className="h-4 w-4 text-cyan-300" />
                <span>Quantum Disease Lab</span>
              </Link>
            </div>

            <a
              href="#solutions"
              className="hero-copy mt-10 inline-flex items-center gap-2 font-mono text-xs text-slate-400 hover:text-lime-300 transition-colors"
            >
              <ArrowDown className="h-3.5 w-3.5" /> Scroll to scrub the 3-stage quantum mission
            </a>
          </div>

          {/* Right: Weightless 3D Glassmorphic Card Stack with Cursor Tilt */}
          <div className="lg:col-span-6">
            <HeroSpatialStack stats={stats} />
          </div>
        </div>
      </section>

      {/* SECTION 2: PINNED SCROLL-DRIVEN FEATURE SHOWCASE + SVG DRAW-ON CONNECTORS */}
      <ScrollShowcasePinned stats={stats} />

      {/* SECTION 3: INTERACTIVE SPATIAL BENTO GRID */}
      <SpatialBentoGrid stats={stats} authenticated={Boolean(user)} />

      {/* FOOTER */}
      <footer className="mx-auto max-w-7xl px-4 pb-12 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0A140F]/80 px-6 py-4 text-xs text-slate-400 backdrop-blur-md">
          <span className="inline-flex items-center gap-2">
            <Sprout className="h-4 w-4 text-lime-400" />
            <strong className="text-white">Kanmani (ಕಣ್ಮಣಿ)</strong> · AgroSense AI Quantum Robotics
          </span>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <Activity className="h-3.5 w-3.5" />
              4q Entangled VQC ({stats.qAcc} · {stats.qParams} params)
            </span>
            <span className="inline-flex items-center gap-1.5 text-lime-300">
              <Radio className="h-3.5 w-3.5" />
              Gazebo Harmonic 8.15 Live Link
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
