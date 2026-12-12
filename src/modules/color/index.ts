import type { ScreeningModule } from '../../core/types';
import { ColorResultView } from './components/ColorResultView';
import { ColorTest } from './components/ColorTest';
import { strings } from './strings';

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
