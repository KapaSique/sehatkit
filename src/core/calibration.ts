/**
 * Physical screen calibration shared by size-dependent tests (vision, near vision, colour plates).
 * The user matches an on-screen outline to a real ID-1 card (bank/ID/SIM-carrier card: 85.60 × 53.98 mm).
 */
export const ID1_CARD_MM = { width: 85.6, height: 53.98 };

const KEY = 'sehatkit.calibration.v1';

export interface Calibration {
  /** CSS pixels per millimetre on this device. */
  pxPerMm: number;
  method: 'card' | 'estimate';
  at: number;
}

/** Fallback when the user skips calibration: CSS reference pixel is 96/in ≈ 3.78 px/mm (inaccurate on phones). */
export const ESTIMATE: Calibration = { pxPerMm: 96 / 25.4, method: 'estimate', at: 0 };

export function getCalibration(): Calibration | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Calibration) : null;
  } catch {
    return null;
  }
}

export function setCalibration(c: Calibration): void {
  localStorage.setItem(KEY, JSON.stringify(c));
}

export function clearCalibration(): void {
  localStorage.removeItem(KEY);
}
