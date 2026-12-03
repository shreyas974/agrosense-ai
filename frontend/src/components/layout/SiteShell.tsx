import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowUpRight, Sprout } from 'lucide-react';
import { useKanmaniStats } from '../../hooks/useKanmaniStats';

gsap.registerPlugin(ScrollTrigger);

interface SiteShellProps {
  children: React.ReactNode;
}

const EDITORIAL_PATHS = new Set(['/', '/work', '/solutions', '/about', '/contact']);

export const SiteShell: React.FC<SiteShellProps> = ({ children }) => {
  const location = useLocation();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const stats = useKanmaniStats();

  const isEditorial = EDITORIAL_PATHS.has(location.pathname);

  // Global Lenis smooth scroll synced strictly to GSAP's ticker (single loop)
  useEffect(() => {
    const mm = gsap.matchMedia();
    let tickerFn: ((time: number) => void) | null = null;

    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({
        duration: 1.15,
        smoothWheel: true,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      tickerFn = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);

      return () => {
        if (tickerFn) {
          gsap.ticker.remove(tickerFn);
          tickerFn = null;
        }
        lenis.destroy();
        lenisRef.current = null;
      };
    });

    return () => mm.revert();
  }, []);

  // Route transition entrance + scroll reset + ScrollTrigger refresh on pathname change
  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    const node = pageRef.current;
    if (!node) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          node,
          { autoAlpha: 0, y: 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            ease: 'expo.out',
            clearProps: 'transform',
            onComplete: () => {
              ScrollTrigger.refresh();
              lenisRef.current?.resize();
            },
          }
        );

        if (progressRef.current && isEditorial) {
          gsap.fromTo(
            progressRef.current,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: node,
                start: 'top top',
                end: 'bottom bottom',
                scrub: true,
              },
            }
          );
        }
      }, pageRef);

      return () => ctx.revert();
    });

    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(node, { autoAlpha: 1, y: 0 });
      ScrollTrigger.refresh();
    });

    return () => mm.revert();
  }, [location.pathname, isEditorial]);

  // Anchor link smooth scroll delegation for #section links
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href || href.length <= 1) return;
      const dest = document.getElementById(decodeURIComponent(href.slice(1)));
      if (dest && lenisRef.current) {
        e.preventDefault();
        lenisRef.current.scrollTo(dest as HTMLElement, { offset: -86 });
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <div className={isEditorial ? 'paper-grain min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200' : 'min-h-screen'}>
      {isEditorial && (
        <div
          ref={progressRef}
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 z-50 h-[2.5px] origin-left bg-[var(--accent-primary)]"
          style={{ transform: 'scaleX(0)' }}
        />
      )}

      <main id="main-content" tabIndex={-1} ref={pageRef} key={location.pathname}>
        {children}
      </main>

      {isEditorial && (
        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
            <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
              <div className="md:col-span-5">
                <Link to="/" className="inline-flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)]">
                    <Sprout className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-xl font-bold tracking-tight text-[var(--text-primary)]">
                    Kanmani <span className="font-kannada text-[var(--accent-primary)]">ಕಣ್ಮಣಿ</span>
                  </span>
                </Link>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
                  Autonomous precision tomato inspection combining a 4-qubit PennyLane
                  quantum classifier with live Gazebo Harmonic robotics and Kannada/English
                  voice guidance.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
                <div>
                  <div className="font-display text-sm font-bold text-[var(--text-primary)]">Explore</div>
                  <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                    <li><Link to="/" className="transition-colors hover:text-[var(--accent-primary)]">Overview</Link></li>
                    <li><Link to="/work" className="transition-colors hover:text-[var(--accent-primary)]">Work &amp; Modules</Link></li>
                    <li><Link to="/about" className="transition-colors hover:text-[var(--accent-primary)]">About &amp; Research</Link></li>
                    <li><Link to="/contact" className="transition-colors hover:text-[var(--accent-primary)]">Field Pilot Inquiry</Link></li>
                  </ul>
                </div>

                <div>
                  <div className="font-display text-sm font-bold text-[var(--text-primary)]">Live Console</div>
                  <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                    <li><Link to="/kanmani-rover" className="transition-colors hover:text-[var(--accent-primary)]">3D Gazebo Twin</Link></li>
                    <li><Link to="/predict" className="transition-colors hover:text-[var(--accent-primary)]">Quantum Disease Lab</Link></li>
                    <li><Link to="/quantum-defense" className="transition-colors hover:text-[var(--accent-primary)]">Quantum Defense</Link></li>
                    <li><Link to="/login" className="transition-colors hover:text-[var(--accent-primary)]">Operator Sign In</Link></li>
                  </ul>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <div className="font-display text-sm font-bold text-[var(--text-primary)]">Recorded benchmark</div>
                  <div className="mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 font-mono text-xs">
                    <div className="text-[var(--text-secondary)]">4q PennyLane VQC</div>
                    <div className="mt-0.5 text-lg font-bold text-[var(--accent-primary)]">{stats.qAcc}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {stats.qParams} params on n={stats.n} test
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
              <span>
                Kanmani AgroSense AI — PennyLane statevector simulation (<code>default.qubit</code>) &amp; Gazebo Harmonic 8.15.
              </span>
              <Link
                to="/kanmani-rover"
                className="inline-flex items-center gap-1 font-display font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Open live 3D simulator <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};

