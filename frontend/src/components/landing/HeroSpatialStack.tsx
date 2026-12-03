import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export interface LiveKanmaniStats {
  qAcc: string;
  cAcc: string;
  pca4LrAcc: string;
  pca4MlpAcc: string;
  n: number;
  qParams: number;
  qDepth: number;
  qGates: number;
  qLatencyMs: string;
}

export function HeroSpatialStack({ stats }: { stats: LiveKanmaniStats }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      const el = stage.current;
      if (!el) return;
      const ctx = gsap.context(() => {}, el);
      const x = gsap.quickTo(el, 'rotationX', { duration: 0.7, ease: 'power3.out' });
      const y = gsap.quickTo(el, 'rotationY', { duration: 0.7, ease: 'power3.out' });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        x(-((e.clientY - r.top - r.height / 2) / r.height) * 8);
        y(((e.clientX - r.left - r.width / 2) / r.width) * 10);
      };
      const leave = () => {
        x(0);
        y(0);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      return () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
        x.tween.kill();
        y.tween.kill();
        gsap.set(el, { clearProps: 'transform' });
        ctx.revert();
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <div className="perspective-stage relative">
      <div
        ref={stage}
        className="hero-stack-card preserve-3d overflow-hidden rounded-[2rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[0_22px_50px_color-mix(in_srgb,var(--text-primary)_8%,transparent)]"
      >
        <div className="mb-3 flex items-center justify-between font-mono text-xs text-[var(--text-secondary)]">
          <span>Field study / Tomato</span>
          <span className="font-kannada font-semibold text-[var(--accent-primary)]">ಸಸ್ಯ ವೀಕ್ಷಣೆ</span>
        </div>

        <svg
          viewBox="0 0 620 490"
          className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          role="img"
          aria-label="Illustrated tomato inspection field with a rover, camera route and selected leaf"
        >
          <defs>
            <pattern id="field-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M32 0H0V32" fill="none" stroke="var(--border-subtle)" strokeWidth="0.7" />
            </pattern>
            <linearGradient id="leaf-shade" x2="1" y2="1">
              <stop stopColor="var(--status-success)" />
              <stop offset="1" stopColor="var(--specimen-elevated)" />
            </linearGradient>
          </defs>

          <rect width="620" height="490" fill="url(#field-grid)" />

          <g transform="translate(310 265) scale(1 .55) rotate(-30)">
            <rect
              x="-238"
              y="-205"
              width="476"
              height="370"
              rx="14"
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            {[-130, -40, 50].map((y) => (
              <g key={y}>
                <rect
                  x="-190"
                  y={y}
                  width="375"
                  height="36"
                  rx="18"
                  fill="var(--border-subtle)"
                />
                {[-155, -88, -21, 46, 113, 169].map((x) => (
                  <g key={x} transform={`translate(${x} ${y + 16})`}>
                    <ellipse rx="16" ry="11" fill="var(--status-success)" fillOpacity="0.82" />
                    <path
                      d="M-16 0Q0-35 16 0M0-18V15"
                      fill="none"
                      stroke="var(--specimen-elevated)"
                      strokeWidth="3.5"
                    />
                    <circle cx="8" cy="2" r="5" fill="var(--status-error)" />
                  </g>
                ))}
              </g>
            ))}

            <path
              d="M-218 130V-180H220V130H-218M-218 5H215"
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="3"
              strokeDasharray="8 6"
            />

            <g transform="translate(-95 132)">
              <rect x="-31" y="-22" width="62" height="44" rx="8" fill="var(--specimen-bg)" />
              <rect x="-26" y="-16" width="52" height="30" rx="5" fill="var(--bg-surface)" />
              <path
                d="M-14-23v-12h26v12"
                stroke="var(--specimen-elevated)"
                strokeWidth="6"
                fill="none"
              />
              <circle r="8" fill="var(--accent-primary)" />
              <path
                d="M28 0h35l18-28"
                stroke="var(--specimen-bg)"
                strokeWidth="7"
                fill="none"
              />
            </g>
          </g>

          <path d="M347 273L438 157H558" stroke="var(--accent-primary)" strokeWidth="1.6" fill="none" />
          <circle cx="347" cy="273" r="12" stroke="var(--accent-primary)" fill="none" />
          <circle cx="347" cy="273" r="4" fill="var(--accent-primary)" />

          <g transform="translate(459 93)">
            <circle r="65" fill="var(--bg-surface)" stroke="var(--border-strong)" />
            <path d="M-30 32C-66-14-18-51 32-39C55 8 16 47-30 32Z" fill="url(#leaf-shade)" />
            <path
              d="M-37 43L29-35M-14 15L-34-9M1-2L0-30M12-15L36-9"
              fill="none"
              stroke="var(--accent-tint)"
              strokeWidth="2"
            />
            <circle cx="13" cy="10" r="5" fill="var(--status-warning)" />
            <circle cx="-19" cy="-9" r="3" fill="var(--status-warning)" />
          </g>

          <text
            x="36"
            y="440"
            fill="var(--text-secondary)"
            fontSize="13"
            fontFamily="JetBrains Mono, monospace"
          >
            Planned route
          </text>
          <text
            x="426"
            y="184"
            fill="var(--accent-primary)"
            fontSize="12"
            fontFamily="JetBrains Mono, monospace"
          >
            Leaf inspection point
          </text>
        </svg>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
            Simulation illustration
          </span>
          <span className="font-semibold text-[var(--text-primary)]">
            4-qubit model / {stats.qParams} parameters
          </span>
        </div>
      </div>

      <div className="hero-stack-card mt-4 flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5 text-sm shadow-sm">
        <span className="font-editorial italic text-[var(--text-primary)]">
          See the plant. Understand the evidence.
        </span>
        <span className="font-display text-sm font-bold text-[var(--accent-primary)]">K.</span>
      </div>
    </div>
  );
}
