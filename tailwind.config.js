/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        neon: {
          magenta: '#ff2ea6',
          pink: '#ff6ec7',
          cyan: '#22e8ff',
          blue: '#3b6bff',
          gold: '#ffc73a',
          amber: '#ff9f1c',
          lime: '#b6ff3a',
          violet: '#a855f7',
        },
        void: {
          900: '#04010a',
          800: '#0a0416',
          700: '#120a24',
          600: '#1b1035',
          500: '#261748',
        },
        chrome: {
          light: '#f4f7ff',
          mid: '#9aa7c7',
          dark: '#4a5372',
        },
      },
      fontFamily: {
        deco: ['"Big Shoulders Display"', '"Oswald"', '"Arial Narrow"', 'Impact', 'sans-serif'],
        mono: ['"Share Tech Mono"', '"Courier New"', 'monospace'],
        body: ['"Rajdhani"', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'neon-magenta': '0 0 6px #ff2ea6, 0 0 18px #ff2ea655, 0 0 40px #ff2ea633',
        'neon-cyan': '0 0 6px #22e8ff, 0 0 18px #22e8ff55, 0 0 40px #22e8ff33',
        'neon-gold': '0 0 6px #ffc73a, 0 0 18px #ffc73a55, 0 0 40px #ffc73a33',
        'inset-chrome': 'inset 0 1px 0 #ffffff55, inset 0 -2px 6px #00000099',
      },
      keyframes: {
        'marquee-blink': {
          '0%, 100%': { opacity: '1', filter: 'brightness(1.5)' },
          '50%': { opacity: '0.25', filter: 'brightness(0.6)' },
        },
        'pulse-glow': {
          '0%, 100%': { filter: 'drop-shadow(0 0 4px currentColor)' },
          '50%': { filter: 'drop-shadow(0 0 16px currentColor)' },
        },
        'symbol-pop': {
          '0%': { transform: 'scale(1) rotate(0deg)' },
          '35%': { transform: 'scale(1.35) rotate(-7deg)' },
          '70%': { transform: 'scale(1.12) rotate(5deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(120%)', opacity: '0' },
          '12%': { transform: 'translateX(0)', opacity: '1' },
          '88%': { transform: 'translateX(0)', opacity: '1' },
          '100%': { transform: 'translateX(120%)', opacity: '0' },
        },
        'rise-fade': {
          '0%': { transform: 'translateY(0) scale(1)', opacity: '1' },
          '100%': { transform: 'translateY(-70px) scale(1.4)', opacity: '0' },
        },
        'scan-lines': {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '0 8px' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'marquee-blink': 'marquee-blink 1.2s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 1.6s ease-in-out infinite',
        'symbol-pop': 'symbol-pop 0.55s cubic-bezier(.22,1.4,.36,1) infinite',
        'slide-in-right': 'slide-in-right 4.5s ease-in-out forwards',
        'rise-fade': 'rise-fade 0.9s ease-out forwards',
        'spin-slow': 'spin-slow 14s linear infinite',
      },
    },
  },
  plugins: [],
};
