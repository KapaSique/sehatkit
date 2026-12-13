import { lazy } from 'react';
import type { ScreeningModule } from '../../core/types';
import { strings } from './strings';

// Test screens load on demand: the home screen ships without them.
const PulseResultView = lazy(() => import('./components/PulseResultView').then((m) => ({ default: m.PulseResultView })));
const PulseTest = lazy(() => import('./components/PulseTest').then((m) => ({ default: m.PulseTest })));

/** Resting heart rate and rhythm screen by camera photoplethysmography (fingertip over camera + flash). */
export const pulseModule: ScreeningModule = {
  id: 'pulse',
  ns: 'pulse',
  icon: '❤️',
  title: 'title',
  blurb: 'blurb',
  minutes: 1,
  needs: ['camera', 'light'],
  strings,
  Component: PulseTest,
  ResultView: PulseResultView,
  keyMetrics: ['bpm', 'irr', 'rest'],
};
