import { useCallback, useState, type ReactNode } from 'react';
import { type Calibration, getCalibration } from '../../../core/calibration';
import { CalibrateScreen } from './CalibrateScreen';

/** Current calibration plus a refresh function (call after CalibrateScreen finishes). */
export function useCalibration(): [Calibration | null, () => void] {
  const [cal, setCal] = useState<Calibration | null>(getCalibration);
  const refresh = useCallback(() => setCal(getCalibration()), []);
  return [cal, refresh];
}

/**
 * Renders `children(calibration)` once the screen has a calibration; if none exists yet, shows
 * CalibrateScreen inline first (the user may skip → flagged estimate). For any size-dependent test:
 *   <CalibrationGate onCancel={onExit}>{(cal) => <MyTest pxPerMm={cal.pxPerMm} />}</CalibrationGate>
 */
export function CalibrationGate({ children, onCancel }: { children: (cal: Calibration) => ReactNode; onCancel: () => void }) {
  const [cal, refresh] = useCalibration();
  if (!cal) return <CalibrateScreen onDone={refresh} onCancel={onCancel} />;
  return <>{children(cal)}</>;
}
