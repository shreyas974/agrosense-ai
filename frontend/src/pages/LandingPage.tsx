import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowUpRight, Atom } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useKanmaniStats } from '../hooks/useKanmaniStats';
import { HeroSpatialStack } from '../components/landing/HeroSpatialStack';
import { ScrollShowcasePinned } from '../components/landing/ScrollShowcasePinned';
import { SpatialBentoGrid } from '../components/landing/SpatialBentoGrid';

gsap.registerPlugin(ScrollTrigger);

const HERO_LINE_1 = ['A', 'closer', 'look.'];
const HERO_LINE_2 = ['A', 'healthier', 'field.'];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const stats = useKanmaniStats();
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: 'power4.out' }, delay: 0.06 });

        tl.fromTo(
          '.hero-grid-line',
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 1.2, stagger: 0.06, ease: 'power2.out' },
          0
        )
          .from('.hero-lead-tag', { y: 14, autoAlpha: 0, duration: 0.5 }, 0.05)
          .from(
            '.hero-word',
            {
              yPercent: 116,
              autoAlpha: 0,
              duration: 0.82,
              stagger: 0.055,
              ease: 'power4.out',
            },
            0.14
          )
          .from('.hero-copy', { y: 18, autoAlpha: 0, duration: 0.65, ease: 'power3.out' }, 0.45)
          .fromTo(
            '.hero-cta',
            { y: 12 },
            { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
            0.55
          )
          .from(
            '.hero-stack-card',
            { y: 26, autoAlpha: 0, duration: 0.72, stagger: 0.1, ease: 'power3.out' },
            0.34
          );

        gsap.to('.hero-arch-svg', {
          yPercent: 12,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }, heroRef);

      if (document.fonts && document.fonts.ready) {
        void document.fonts.ready.then(() => ScrollTrigger.refresh());
      }

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <div className="relative overflow-x-clip">
      {/* SECTION 1: KINETIC EDITORIAL HERO + FLOATING 3D SPECIMEN STACK */}
      <section
        ref={heroRef}
        className="relative mx-auto flex min-h-[calc(100vh-65px)] max-w-7xl flex-col justify-center px-4 pt-12 pb-20 sm:px-8"
      >
        {/* Bespoke Architectural Botanical Contour SVG Backdrop */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 720"
          preserveAspectRatio="xMidYMid slice"
          className="hero-arch-svg pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-60"
        >
          {[120, 260, 400, 540].map((y, i) => (
            <path
              key={y}
              d={`M -40 ${y} C 280 ${y - 42 + i * 12}, 620 ${y + 56 - i * 10}, 920 ${y - 18} T 1260 ${y + 12}`}
              fill="none"
              stroke={i % 2 === 0 ? 'var(--border-subtle)' : 'var(--bg-elevated)'}
              strokeWidth="1.2"
              pathLength={1}
              strokeDasharray={1}
              className="hero-grid-line"
            />
          ))}
          {[220, 600, 980].map((x) => (
            <path
              key={x}
              d={`M ${x} 0 L ${x} 720`}
              fill="none"
              stroke="var(--border-subtle)"
              strokeOpacity="0.65"
              strokeWidth="1"
              pathLength={1}
              strokeDasharray={1}
              className="hero-grid-line"
            />
          ))}
        </svg>

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="hero-lead-tag inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-sm">
              <Atom className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>
                Kanmani <span className="font-kannada font-semibold text-[var(--accent-primary)]">ಕಣ್ಮಣಿ</span> — Precision Tomato Robotics
              </span>
            </div>

            <h1
              className="mt-6 font-display font-bold tracking-[-0.035em] text-[var(--text-primary)]"
              style={{ fontSize: 'var(--type-hero)', lineHeight: 1.02 }}
            >
              <span className="block">
                {HERO_LINE_1.map((word) => (
                  <span key={word} className="mr-[0.26em] inline-block overflow-hidden align-bottom pb-1">
                    <span className="hero-word inline-block">{word}</span>
                  </span>
                ))}
              </span>
              <span className="block font-display font-semibold text-[var(--text-primary)]">
                {HERO_LINE_2.map((word) => (
                  <span key={word} className="mr-[0.24em] inline-block overflow-hidden align-bottom pb-1">
                    <span className="hero-word inline-block">{word}</span>
                  </span>
                ))}
              </span>
            </h1>

            <p className="hero-copy mt-6 max-w-[54ch] text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Explore a rover that inspects tomato plants, compares classical and quantum models, and returns with evidence. Recorded quantum benchmark:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">{stats.qAcc}</strong> on n={stats.n} held-out PlantVillage samples. Research results are not a field diagnosis.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={user ? '/kanmani-rover' : '/login'}
                className="hero-cta group inline-flex items-center gap-3 rounded-full bg-[var(--accent-primary)] py-2.5 pl-6 pr-2.5 font-display text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:scale-[1.02] hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span>Enter the field lab</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-contrast)]/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/work"
                className="hero-cta inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 font-display text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent-primary)]"
              >
                Explore the research
              </Link>
            </div>

            <a
              href="#mission-sequence"
              className="hero-copy mt-10 inline-flex items-center gap-2 font-mono text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-primary)]"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              Scroll to walk through the 3-stage field mission
            </a>
          </div>

          <div className="lg:col-span-6">
            <HeroSpatialStack stats={stats} />
          </div>
        </div>
      </section>

      {/* SECTION 2: SCROLL-PINNED NARRATIVE SHOWCASE + SELF-DRAWING SVG CONNECTORS */}
      <ScrollShowcasePinned stats={stats} />

      {/* SECTION 3: INTERACTIVE SPATIAL BENTO GRID */}
      <SpatialBentoGrid stats={stats} authenticated={Boolean(user)} />

      {/* BOTTOM EDITORIAL CONVERSION BAND */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-8">
        <div className="specimen-glass grid grid-cols-1 items-center gap-8 rounded-[2rem] p-8 text-[var(--specimen-text)] sm:p-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h2
              className="font-display font-bold tracking-tight text-[var(--specimen-text)]"
              style={{ fontSize: 'var(--type-h2)', lineHeight: 1.08 }}
            >
              Ready to evaluate Kanmani on your tomato crop plots or research cluster?
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--specimen-muted)] sm:text-base">
              Run live leaf inference on PlantVillage test samples right now, inspect the 3D Gazebo
              rover twin, or schedule a guided technical pilot with our engineering team.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-contrast)] px-6 py-3 font-display text-sm font-bold text-[var(--text-primary)] transition-transform hover:scale-[1.02]"
            >
              Schedule a field pilot <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--specimen-border)] px-5 py-3 font-display text-sm font-semibold text-[var(--specimen-text)] transition-colors hover:border-[var(--specimen-accent)] hover:text-[var(--specimen-accent)]"
            >
              Read research notes
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
