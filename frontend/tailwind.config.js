/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Kannada"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        kannada: ['"Noto Sans Kannada"', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      colors: {
        agro: {
          canvas: '#0A100C',
          panel: 'rgba(18, 26, 20, 0.78)',
          lime: '#84CC16',
          emerald: '#22C55E',
          amber: '#F59E0B',
          danger: '#EF4444',
          sand: '#F7F3EB',
          forest: '#14532D',
        },
      },
      boxShadow: {
        glass: '0 20px 50px rgba(0, 0, 0, 0.45)',
        bento: '0 10px 30px rgba(20, 83, 45, 0.06)',
      },
    },
  },
  plugins: [],
};
