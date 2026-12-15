import { navigate } from '../core/router';
import { CalibrateScreen } from '../modules/vision/calibrate/CalibrateScreen';

/** Screen-size calibration (built by the vision module), reached from Settings. */
export function Calibrate() {
  const back = () => navigate('/settings');
  return <CalibrateScreen onDone={back} onCancel={back} />;
}
