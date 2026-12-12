import { makeStub } from '../_stub';
export const visionModule = makeStub('vision', '👁️', 'Distance vision');
export const nearModule = makeStub('near', '📖', 'Near vision & reading glasses');

/** Screen-size calibration UI (stub — vision agent replaces). */
export function CalibrateScreen({ onDone }: { onDone: () => void; onCancel: () => void }) {
  onDone();
  return null;
}
