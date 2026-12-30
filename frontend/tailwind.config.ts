import type { Config } from 'tailwindcss';

/**
 * SOMS design tokens.
 *
 * Colors are declared as space-separated RGB channels in globals.css
 * (e.g. `--c-primary: 79 70 229`) so Tailwind can apply opacity modifiers
 * (`bg-primary/50`). Elevation uses the neumorphic dual-direction shadows.
 * This file is the single mapping from CSS custom properties to utilities;
 * components never hardcode hex values.
 */
const withAlpha = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Structural surfaces
        bg: withAlpha('--c-bg'),
        surface: withAlpha('--c-surface'),
        'surface-raised': withAlpha('--c-surface-raised'),
        'surface-sunken': withAlpha('--c-surface-sunken'),
        border: withAlpha('--c-border'),
        // Text / ink
        ink: withAlpha('--c-ink'),
        'ink-muted': withAlpha('--c-ink-muted'),
        'ink-subtle': withAlpha('--c-ink-subtle'),
        'ink-inverse': withAlpha('--c-ink-inverse'),
        // Accent + semantic
        primary: {
          DEFAULT: withAlpha('--c-primary'),
          hover: withAlpha('--c-primary-hover'),
          soft: withAlpha('--c-primary-soft'),
          ink: withAlpha('--c-primary-ink'),
        },
        success: {
          DEFAULT: withAlpha('--c-success'),
          soft: withAlpha('--c-success-soft'),
          ink: withAlpha('--c-success-ink'),
        },
        warning: {
          DEFAULT: withAlpha('--c-warning'),
          soft: withAlpha('--c-warning-soft'),
          ink: withAlpha('--c-warning-ink'),
        },
        danger: {
          DEFAULT: withAlpha('--c-danger'),
          soft: withAlpha('--c-danger-soft'),
          ink: withAlpha('--c-danger-ink'),
        },
        info: {
          DEFAULT: withAlpha('--c-info'),
          soft: withAlpha('--c-info-soft'),
          ink: withAlpha('--c-info-ink'),
        },
        ring: withAlpha('--c-ring'),
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
        xs: ['0.75rem', { lineHeight: '1.1rem' }],
        sm: ['0.8125rem', { lineHeight: '1.25rem' }],
        base: ['0.875rem', { lineHeight: '1.4rem' }],
        md: ['0.9375rem', { lineHeight: '1.5rem' }],
        lg: ['1.0625rem', { lineHeight: '1.6rem' }],
        xl: ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
      },
      borderRadius: {
        sm: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
      },
      spacing: {
        '4.5': '1.125rem',
        '18': '4.5rem',
        '72': '18rem',
      },
      boxShadow: {
        // Neumorphic dual-direction elevation (raised)
        neu: '6px 6px 14px rgb(var(--c-shadow-dark) / 0.45), -6px -6px 14px rgb(var(--c-shadow-light) / 0.9)',
        'neu-sm': '3px 3px 7px rgb(var(--c-shadow-dark) / 0.4), -3px -3px 7px rgb(var(--c-shadow-light) / 0.85)',
        'neu-lg': '10px 10px 24px rgb(var(--c-shadow-dark) / 0.5), -10px -10px 24px rgb(var(--c-shadow-light) / 0.95)',
        // Pressed / inset
        'neu-inset': 'inset 3px 3px 7px rgb(var(--c-shadow-dark) / 0.5), inset -3px -3px 7px rgb(var(--c-shadow-light) / 0.9)',
        'neu-pressed': 'inset 2px 2px 5px rgb(var(--c-shadow-dark) / 0.55), inset -2px -2px 5px rgb(var(--c-shadow-light) / 0.85)',
        // Flat overlay elevation for popovers/menus (not neumorphic — needs contrast)
        overlay: '0 10px 30px -8px rgb(15 23 42 / 0.25), 0 4px 10px -4px rgb(15 23 42 / 0.12)',
        'overlay-sm': '0 6px 18px -6px rgb(15 23 42 / 0.2)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'slide-in-left': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.18s ease-out',
        'scale-in': 'scale-in 0.16s ease-out',
        'slide-in-right': 'slide-in-right 0.22s ease-out',
        'slide-in-left': 'slide-in-left 0.22s ease-out',
      },
      screens: {
        xs: '390px',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1440px',
      },
    },
  },
  plugins: [],
};

export default config;
