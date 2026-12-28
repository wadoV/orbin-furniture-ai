import { BREAKPOINTS } from './src/config/breakpoints.js'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    // Mismas utilidades por defecto (sm/md/lg/xl/2xl) + alias semánticos tablet/desktop desde breakpoints.js
    screens: {
      sm: '640px',
      md: '768px',
      tablet: BREAKPOINTS.tablet + 'px',
      lg: '1024px',
      xl: '1280px',
      desktop: BREAKPOINTS.desktop + 'px',
      '2xl': '1536px',
    },
    extend: {
      colors: {
        // Escala de superficies (de más oscura a más clara): 1 = DEFAULT #1A1A1A · 2 #212121 · 3 #2A2A2A · 4 #333333 (hover/relieve sobre 3)
        surface: { DEFAULT: '#1A1A1A', 1: '#1A1A1A', 2: '#212121', 3: '#2A2A2A', 4: '#333333' },
        border: '#2E2E2E',
        primary: { DEFAULT: '#F5A623', hover: '#E8951A', dark: '#C47A0F' },
        success: '#22C55E',
        danger:  { DEFAULT: '#EF4444', fg: '#F87171' }, // fg = rojo para TEXTO (>=4.5:1 sobre las 4 superficies); DEFAULT solo fondos/bordes
        warning: '#F59E0B',
        muted:   '#A0A0A0', // texto atenuado accesible (>=4.5:1 sobre #0D0D0D/#1A1A1A/#212121/#2A2A2A)
        subtle:  '#6B6B6B', // SOLO bordes/decoración, nunca texto
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'glow-sm': '0 0 12px rgba(245,166,35,0.25)',
        'glow':    '0 0 24px rgba(245,166,35,0.35)',
        'glow-lg': '0 0 48px rgba(245,166,35,0.30)',
      },
      backgroundImage: {
        'gradient-primary': 'linear-gradient(135deg, #F5A623 0%, #C47A0F 100%)',
      },
      animation: {
        'slide-grid': 'slideGrid 28s linear infinite',
      },
      keyframes: {
        slideGrid: {
          '0%':   { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '48px 48px' },
        },
      },
    },
  },
  plugins: [],
}
