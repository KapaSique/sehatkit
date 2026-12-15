import { useMemo, type ReactNode } from 'react';
import { Theme, defineTheme } from '@astryxdesign/core/theme';
import { defaultThemeSlug, themes } from '../astryx-themes';
import { useSettings } from '../core/settings';

const sehat = themes[defaultThemeSlug];

/** Settings → "High contrast": pure black, white ink, yellow action colour (≥ 7:1 everywhere). */
const HIGH_CONTRAST = {
  '--color-background-body': '#000000',
  '--color-background-surface': '#000000',
  '--color-background-card': '#000000',
  '--color-background-popover': '#111111',
  '--color-background-muted': '#161616',
  '--color-background-inverted': '#000000',
  '--color-neutral': 'rgba(255, 255, 255, 0.14)',
  '--color-overlay-hover': 'rgba(255, 255, 255, 0.12)',
  '--color-overlay-pressed': 'rgba(255, 255, 255, 0.2)',
  '--color-text-primary': '#FFFFFF',
  '--color-text-secondary': '#F2F2F2',
  '--color-text-disabled': '#BDBDBD',
  '--color-icon-primary': '#FFFFFF',
  '--color-icon-secondary': '#F2F2F2',
  '--color-accent': '#FFD400',
  '--color-accent-muted': '#2A2400',
  '--color-on-accent': '#000000',
  '--color-text-accent': '#FFD400',
  '--color-icon-accent': '#FFD400',
  '--color-border': '#FFFFFF',
  '--color-border-emphasized': '#FFFFFF',
  '--color-border-control': '#FFFFFF',
  '--color-track': '#5A5A5A',
  '--color-shadow': 'transparent',
  '--color-success': '#6BFF9B',
  '--color-success-muted': '#002A10',
  '--color-on-success': '#000000',
  '--color-on-success-muted': '#6BFF9B',
  '--color-text-success': '#6BFF9B',
  '--color-warning': '#FFD400',
  '--color-warning-muted': '#2A2300',
  '--color-on-warning': '#000000',
  '--color-on-warning-muted': '#FFD400',
  '--color-text-warning': '#FFD400',
  '--color-error': '#FF8A80',
  '--color-error-muted': '#330000',
  '--color-on-error': '#000000',
  '--color-on-error-muted': '#FF8A80',
  '--color-text-error': '#FF8A80',
  '--color-info': '#00E5FF',
  '--color-info-muted': '#002A30',
  '--color-on-info': '#000000',
  '--color-on-info-muted': '#00E5FF',
  '--color-text-info': '#00E5FF',
  // Token and Badge take their colours from the categorical set, which stays dark-on-light otherwise
  '--color-background-green': '#002A10',
  '--color-border-green': '#6BFF9B',
  '--color-icon-green': '#6BFF9B',
  '--color-text-green': '#6BFF9B',
} as const;

const LARGE_TEXT = {
  typography: { scale: { base: 21, ratio: 1.2 } },
  adaptations: { rules: [{ when: { width: { from: 'lg' as const } }, value: { typography: { scale: { base: 21, ratio: 1.22 } } } }] },
};

/** Root theme: the built Sehat theme, or a runtime variant of it for high contrast and/or large text. */
export function AppTheme({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const high = settings.contrast === 'high';
  const large = settings.textSize === 'large';
  const theme = useMemo(() => {
    if (!high && !large) return sehat;
    return defineTheme({
      name: `sehat-${high ? 'hc' : 'std'}-${large ? 'lg' : 'md'}`,
      extends: sehat,
      ...(large ? LARGE_TEXT : {}),
      ...(high ? { tokens: HIGH_CONTRAST } : {}),
    });
  }, [high, large]);
  return (
    <Theme theme={theme} mode="light">
      {children}
    </Theme>
  );
}

/** "Ink" surface for the hero: deep clinic green (12.4:1 with white) and a saffron action. Nested inside AppTheme. */
const INK = {
  '--color-background-body': '#0B3B36',
  '--color-background-surface': '#0B3B36',
  '--color-background-card': '#0F4640',
  '--color-background-muted': '#134E47',
  '--color-neutral': 'rgba(255, 255, 255, 0.1)',
  '--color-overlay-hover': 'rgba(255, 255, 255, 0.08)',
  '--color-overlay-pressed': 'rgba(255, 255, 255, 0.14)',
  '--color-text-primary': '#F6F2E9',
  '--color-text-secondary': '#BFD3CD',
  '--color-icon-primary': '#F6F2E9',
  '--color-icon-secondary': '#A9C2BB',
  '--color-accent': '#F2A541',
  '--color-accent-muted': 'rgba(242, 165, 65, 0.18)',
  '--color-on-accent': '#1A1205',
  '--color-text-accent': '#F2A541',
  '--color-icon-accent': '#F2A541',
  '--color-border': 'rgba(246, 242, 233, 0.14)',
  '--color-border-emphasized': 'rgba(246, 242, 233, 0.28)',
} as const;

export function InkTheme({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const high = settings.contrast === 'high';
  const large = settings.textSize === 'large';
  const theme = useMemo(
    () =>
      defineTheme({
        name: `sehat-ink-${high ? 'hc' : 'std'}-${large ? 'lg' : 'md'}`,
        extends: sehat,
        ...(large ? LARGE_TEXT : {}),
        tokens: high ? HIGH_CONTRAST : INK,
      }),
    [high, large],
  );
  return (
    <Theme theme={theme} mode="light">
      {children}
    </Theme>
  );
}
