import { lazy } from 'react';
import type { ScreeningModule } from '../../core/types';
import { formatBreathMetric } from './format';
import { strings } from './strings';

// Test screens load on demand: the home screen ships without them.
const BreathResultView = lazy(() => import('./components/BreathResultView').then((m) => ({ default: m.BreathResultView })));
const BreathTest = lazy(() => import('./components/BreathTest').then((m) => ({ default: m.BreathTest })));

/** Child breathing rate (WHO IMCI fast-breathing sign of pneumonia), tap counting + accelerometer auto mode. */
export const breathModule: ScreeningModule = {
  id: 'breath',
  ns: 'breath',
  icon: '🫁',
  title: 'title',
  blurb: 'blurb',
  minutes: 3,
  needs: ['helper'],
  strings,
  Component: BreathTest,
  ResultView: BreathResultView,
  keyMetrics: ['br', 'am', 'ds'],
  formatMetric: formatBreathMetric,
};
