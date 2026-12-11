import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-hind)', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#ecfdf8',
          100: '#d1faec',
          200: '#a7f3da',
          300: '#6ee7c3',
          400: '#34d3a8',
          500: '#10b98c',
          600: '#059673',
          700: '#047859',
          800: '#065f48',
          900: '#064e3c',
        },
        ink: {
          900: '#0b1220',
          800: '#111a2e',
          700: '#18233b',
          600: '#22304d',
        },
      },
      keyframes: {
        sosflash: {
          '0%,100%': { backgroundColor: 'rgba(185,28,28,0.94)' },
          '50%': { backgroundColor: 'rgba(127,29,29,0.97)' },
        },
        slideup: {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        fadein: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        sosflash: 'sosflash 1.2s ease-in-out infinite',
        slideup: 'slideup .28s ease-out both',
        fadein: 'fadein .2s ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
