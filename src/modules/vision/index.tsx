import type { ScreeningModule } from '../../core/types';
import { registerStrings } from '../../i18n';
import { CalibrateScreen } from './calibrate/CalibrateScreen';
import { DistanceScale, DistanceTest } from './distance/DistanceTest';
import { formatDistanceMetric } from './distance/format';
import { formatNearMetric } from './near/format';
import { NearDetails, NearTest } from './near/NearTest';
import { nearStrings } from './strings/near';
import { visionStrings } from './strings/vision';

// CalibrateScreen may be opened from settings before any module screen: make sure its strings are registered.
registerStrings('vision', visionStrings);
registerStrings('near', nearStrings);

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
  keyMetrics: ['r', 'l', 'ph'],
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
};

/** Screen-size calibration UI: `{ onDone(): void; onCancel(): void }`. */
export { CalibrateScreen };
/** For other size-dependent tests: inline calibration if none exists yet. */
export { CalibrationGate, useCalibration } from './calibrate/CalibrationGate';
