/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', '"Noto Sans Kannada"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', '"Noto Sans Kannada"', 'system-ui', 'sans-serif'],
        editorial: ['"Fraunces"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        kannada: ['"Noto Sans Kannada"', '"DM Sans"', 'sans-serif'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        'border-subtle': 'var(--border-subtle)',
        'border-strong': 'var(--border-strong)',
        ink: 'var(--text-primary)',
        'ink-secondary': 'var(--text-secondary)',
        accent: {
          DEFAULT: 'var(--accent-primary)',
          hover: 'var(--accent-hover)',
          tint: 'var(--accent-tint)',
          contrast: 'var(--accent-contrast)',
        },
        status: {
          success: 'var(--status-success)',
          warning: 'var(--status-warning)',
          error: 'var(--status-error)',
        },
        specimen: {
          bg: 'var(--specimen-bg)',
          elevated: 'var(--specimen-elevated)',
          border: 'var(--specimen-border)',
          text: 'var(--specimen-text)',
          muted: 'var(--specimen-muted)',
          accent: 'var(--specimen-accent)',
          highlight: 'var(--specimen-highlight)',
        },
      },
      boxShadow: {
        glass: '0 20px 50px rgba(10, 24, 18, 0.35)',
        bento: '0 12px 32px rgba(18, 28, 20, 0.06)',
      },
    },
  },
  plugins: [],
};
