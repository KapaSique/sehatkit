import { defineTheme } from '@astryxdesign/core/theme';

/**
 * SehatKit theme. Light-only on purpose: the vision and colour tests need a bright page, and a predictable
 * look helps health workers who show the screen to someone else. High contrast and large text are runtime
 * variants of this theme (see src/ui/theme.tsx).
 */
export const colorModes = ['light'] as const;

// Generic system fallbacks only: Arabic, Urdu (Nastaliq) and Devanagari stacks are set per language in
// src/ui/sehat.css, using fonts already on the phone.
const SYSTEM_SCRIPTS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export const sehatTheme = defineTheme({
  name: 'sehat',
  typography: {
    scale: { base: 17, ratio: 1.2 },
    body: { family: 'Figtree', fallbacks: SYSTEM_SCRIPTS },
    heading: {
      family: 'Bricolage Grotesque Variable',
      fallbacks: SYSTEM_SCRIPTS,
      weights: { 1: 'semibold', 2: 'semibold', 3: 'semibold', 4: 'semibold' },
    },
    code: { family: 'ui-monospace', fallbacks: "'SF Mono', Menlo, Consolas, monospace" },
  },
  adaptations: {
    rules: [
      // Roomier, more editorial type on wide screens; display-1 grows to ~60px.
      { when: { width: { from: 'lg' } }, value: { typography: { scale: { base: 17, ratio: 1.25 } } } },
    ],
  },
  // Press 120–150 ms, enter 220 ms, sheets 450 ms (brief §Motion).
  motion: { fast: 150, medium: 220, slow: 450, ratio: 0.75 },
  tokens: {
    // Surfaces: warm paper, not grey.
    '--color-background-body': '#F3EFE6',
    '--color-background-surface': '#FBF9F4',
    '--color-background-card': '#FFFFFF',
    '--color-background-popover': '#FFFFFF',
    '--color-background-muted': '#ECE6DA',
    '--color-background-inverted': '#0B3B36',
    '--color-neutral': 'rgba(18, 26, 24, 0.06)',
    '--color-overlay': 'rgba(14, 26, 24, 0.5)',
    '--color-overlay-hover': 'rgba(18, 26, 24, 0.05)',
    '--color-overlay-pressed': 'rgba(18, 26, 24, 0.1)',

    // Ink
    '--color-text-primary': '#121A18',
    '--color-text-secondary': '#4D5856',
    '--color-text-disabled': '#9EA39C',
    '--color-icon-primary': '#121A18',
    '--color-icon-secondary': '#5C6764',
    '--color-icon-disabled': '#9EA39C',
    '--color-on-dark': '#FFFFFF',
    '--color-on-light': '#121A18',

    // Brand: deep clinic green
    '--color-accent': '#0B5D56',
    '--color-accent-muted': '#D8EAE5',
    '--color-on-accent': '#FFFFFF',
    '--color-text-accent': '#0B5D56',
    '--color-icon-accent': '#0B5D56',

    // Lines
    '--color-border': '#E2DACB',
    '--color-border-emphasized': '#CCC2AF',
    '--color-border-control': '#8B887E',
    '--color-track': '#E2DACB',
    '--color-skeleton': '#E2DACB',
    '--color-shadow': 'rgba(52, 38, 12, 0.09)',

    // Status
    '--color-success': '#1E7B45',
    '--color-success-muted': '#E2F0E6',
    '--color-on-success': '#FFFFFF',
    '--color-on-success-muted': '#14532D',
    '--color-text-success': '#1E7B45',
    '--color-warning': '#E8952E',
    '--color-warning-muted': '#FBEAD2',
    '--color-on-warning': '#1F1300',
    '--color-on-warning-muted': '#6E4300',
    // Saffron splits by job: fill (ink text only), text 4.8:1+, icon/border 3:1.
    '--color-text-warning': '#8A5600',
    '--color-icon-warning': '#C67716',
    '--color-border-warning': '#C67716',
    '--color-error': '#B42318',
    '--color-error-muted': '#FBE2DE',
    '--color-on-error': '#FFFFFF',
    '--color-on-error-muted': '#8F1C13',
    '--color-text-error': '#B42318',
    '--color-info': '#0B5D56',
    '--color-info-muted': '#D8EAE5',
    '--color-on-info': '#FFFFFF',
    '--color-on-info-muted': '#0B4A45',
    '--color-text-info': '#0B5D56',

    // Touch-first control heights: every tap target ≥ 48 px, primary actions 56 px.
    '--size-element-sm': '36px',
    '--size-element-md': '48px',
    '--size-element-lg': '56px',

    // Shape: soft, generous corners
    '--radius-inner': '8px',
    '--radius-element': '12px',
    '--radius-container': '20px',
    '--radius-page': '28px',

    // Motion curves: arrive / move (Emil Kowalski, brief §Motion).
    '--ease-entrance': 'cubic-bezier(0.23, 1, 0.32, 1)',
    '--ease-standard': 'cubic-bezier(0.23, 1, 0.32, 1)',
    '--ease-move': 'cubic-bezier(0.77, 0, 0.175, 1)',
  },
});
