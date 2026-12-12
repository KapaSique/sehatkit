/**
 * Physical screen calibration shared by size-dependent tests (vision, near vision, colour plates).
 * The user matches an on-screen outline to a real ID-1 card (bank/ID/SIM-carrier card: 85.60 × 53.98 mm).
 */
import { safeRemoveItem, safeSetItem } from './safeStorage';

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

/** Kept in memory too, so a calibration still applies for this session when storage is blocked or full. */
let memory: Calibration | null | undefined;

export function getCalibration(): Calibration | null {
  if (memory !== undefined) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Calibration) : null;
  } catch {
    return null;
  }
}

export function setCalibration(c: Calibration): void {
  memory = c;
  safeSetItem(KEY, JSON.stringify(c));
}

export function clearCalibration(): void {
  memory = null;
  safeRemoveItem(KEY);
}
