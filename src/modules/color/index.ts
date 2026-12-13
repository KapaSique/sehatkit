import { lazy } from 'react';
import type { ScreeningModule } from '../../core/types';
import { strings } from './strings';

// Test screens load on demand: the home screen ships without them.
const ColorResultView = lazy(() => import('./components/ColorResultView').then((m) => ({ default: m.ColorResultView })));
const ColorTest = lazy(() => import('./components/ColorTest').then((m) => ({ default: m.ColorTest })));

/** Colour-vision screening with procedurally generated, cone-isolating pseudo-isochromatic plates. */
export const colorModule: ScreeningModule = {
  id: 'color',
  ns: 'color',
  icon: '🎨',
  title: 'title',
  blurb: 'blurb',
  minutes: 2,
  needs: ['light'],
  strings,
  Component: ColorTest,
  ResultView: ColorResultView,
  keyMetrics: ['ty', 'e', 't'],
};
