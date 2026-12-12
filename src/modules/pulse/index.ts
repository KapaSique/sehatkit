import type { ScreeningModule } from '../../core/types';
import { PulseResultView } from './components/PulseResultView';
import { PulseTest } from './components/PulseTest';
import { strings } from './strings';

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
