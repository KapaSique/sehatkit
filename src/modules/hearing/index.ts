import { lazy } from 'react';
import type { ScreeningModule } from '../../core/types';
import { formatHearingMetric } from './logic/metrics';
import { hearingStrings } from './strings';

// Test screens load on demand: the home screen ships without them.
const HearingResultView = lazy(() => import('./components/HearingResultView').then((m) => ({ default: m.HearingResultView })));
const HearingTest = lazy(() => import('./HearingTest').then((m) => ({ default: m.HearingTest })));

/**
 * Hearing screen: red-flag questions + pure-tone screening with consumer earphones.
 * Quick screen (1/2/4 kHz at 25 dB HL est.) or full adaptive check (modified Hughson–Westlake → estimated audiogram),
 * triaged with calibration-robust rules (interaural asymmetry, high-frequency pattern) and WHO 2021 grades.
 */
export const hearingModule: ScreeningModule = {
  id: 'hearing',
  ns: 'hearing',
  icon: '👂',
  title: 'title',
  blurb: 'blurb',
  minutes: 4,
  needs: ['headphones', 'quiet'],
  strings: hearingStrings,
  Component: HearingTest,
  ResultView: HearingResultView,
  keyMetrics: ['m', 'r', 'l'],
  formatMetric: formatHearingMetric,
};
