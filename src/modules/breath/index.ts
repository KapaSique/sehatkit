import type { ScreeningModule } from '../../core/types';
import { BreathResultView } from './components/BreathResultView';
import { BreathTest } from './components/BreathTest';
import { formatBreathMetric } from './format';
import { strings } from './strings';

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
