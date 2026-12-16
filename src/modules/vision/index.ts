import { lazy } from 'react';
import type { ScreeningModule } from '../../core/types';
import { formatDistanceMetric } from './distance/format';
import { formatNearMetric, nearMetricLabel } from './near/format';
import nearStrings from './strings/near/en';
import visionStrings from './strings/vision/en';

// Test screens load on demand: the home screen ships without them.
const DistanceTest = lazy(() => import('./distance/DistanceTest').then((m) => ({ default: m.DistanceTest })));
const DistanceScale = lazy(() => import('./distance/DistanceTest').then((m) => ({ default: m.DistanceScale })));
const NearTest = lazy(() => import('./near/NearTest').then((m) => ({ default: m.NearTest })));
const NearDetails = lazy(() => import('./near/NearTest').then((m) => ({ default: m.NearDetails })));

/** Distance visual acuity (tumbling E, helper mode, per eye, pinhole re-test). */
export const visionModule: ScreeningModule = {
  id: 'vision',
  ns: 'vision',
  icon: '👁️',
  title: 'title',
  blurb: 'blurb',
  minutes: 4,
  needs: ['helper', 'card'],
  strings: visionStrings,
  Component: DistanceTest,
  ResultView: DistanceScale,
  // `ds` (danger sign) comes alone: then no eye was tested
  keyMetrics: ['ds', 'r', 'l', 'ph'],
  formatMetric: formatDistanceMetric,
};

/** Near vision at 40 cm + ready-made reading-glasses power. */
export const nearModule: ScreeningModule = {
  id: 'near',
  ns: 'near',
  icon: '📖',
  title: 'title',
  blurb: 'blurb',
  minutes: 2,
  needs: ['card', 'light'],
  strings: nearStrings,
  Component: NearTest,
  ResultView: NearDetails,
  keyMetrics: ['nv', 'add', 'nr'],
  formatMetric: formatNearMetric,
  metricLabel: nearMetricLabel,
};
