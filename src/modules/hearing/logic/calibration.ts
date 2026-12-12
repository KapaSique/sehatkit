/**
 * dB HL ↔ digital amplitude conversion with a DEFAULT, ESTIMATED device calibration.
 *
 * Phones and consumer earphones are not calibrated, so every dB HL value this module produces is an estimate and is
 * labelled "estimated" in the UI. The model:
 *
 *   SPL at the eardrum (dB) ≈ FULL_SCALE_SPL + 20·log10(amplitude)       (amplitude 1.0 = 0 dBFS sine)
 *   dB HL                   = dB SPL − RETSPL(f)
 *
 * Assumptions (documented so a reviewer can challenge them):
 * 1. The user set the phone media volume to a FIXED position, about 3/4 of maximum, during the guided set-up.
 *    We deliberately do NOT let people adjust the volume to "comfortable": someone with hearing loss would turn it up
 *    and the test would then hide their loss. The reference tone only checks that sound works and is not too loud.
 * 2. At that volume a full-scale sine gives ≈ 90 dB SPL in a typical earbud (consumer earbuds reach roughly
 *    100–105 dB SPL at maximum volume; phone volume curves are roughly −10 to −15 dB at 3/4).
 * 3. RETSPL (reference equivalent threshold SPL) for insert earphones measured in an occluded-ear simulator,
 *    approximately ISO 389-2 — earbuds sit in the ear canal much like insert earphones.
 *
 * Real devices differ by ±10 dB or more per frequency. That is why triage relies mainly on findings that do NOT depend
 * on absolute calibration: the difference between the two ears (same phone, same earphones) and the shape of the
 * audiogram relative to 1 kHz.
 */

export interface Calibration {
  /** Estimated dB SPL produced by a 0 dBFS sine at the guided volume. */
  fullScaleSpl: number;
  /** Reference equivalent threshold SPL per frequency (Hz → dB). */
  retspl: Record<number, number>;
}

/** Approximate ISO 389-2 RETSPL values, insert earphones, occluded-ear simulator (dB re 20 µPa). */
export const RETSPL_INSERT: Record<number, number> = {
  125: 28,
  250: 17.5,
  500: 9.5,
  1000: 5.5,
  1500: 9.5,
  2000: 11.5,
  3000: 13,
  4000: 15,
  6000: 16,
  8000: 15.5,
};

export const DEFAULT_CALIBRATION: Calibration = { fullScaleSpl: 90, retspl: RETSPL_INSERT };

/** Never present tones above this estimated level, whatever the device headroom (hearing safety). */
export const SAFETY_MAX_HL = 80;
/** Lowest level on a standard audiogram. */
export const MIN_TEST_LEVEL = -10;
/** Keep at least this much digital headroom (dB) below full scale to avoid clipping/distortion. */
export const HEADROOM_DB = 3;

/** RETSPL at any frequency: log-frequency linear interpolation between table points, clamped at the ends. */
export function retsplAt(freq: number, cal: Calibration = DEFAULT_CALIBRATION): number {
  const table = cal.retspl;
  if (table[freq] !== undefined) return table[freq];
  const fs = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);
  if (freq <= fs[0]) return table[fs[0]];
  if (freq >= fs[fs.length - 1]) return table[fs[fs.length - 1]];
  let i = 0;
  while (fs[i + 1] < freq) i++;
  const f0 = fs[i];
  const f1 = fs[i + 1];
  const w = Math.log2(freq / f0) / Math.log2(f1 / f0);
  return table[f0] + w * (table[f1] - table[f0]);
}

/** Estimated dB HL produced by a full-scale (amplitude 1.0) sine at `freq`. */
export function fullScaleHL(freq: number, cal: Calibration = DEFAULT_CALIBRATION): number {
  return cal.fullScaleSpl - retsplAt(freq, cal);
}

/** Linear sine amplitude (0..1) for a tone at `dbHL` (estimated). Clamped to full scale. */
export function dbHLToAmplitude(dbHL: number, freq: number, cal: Calibration = DEFAULT_CALIBRATION): number {
  const amp = Math.pow(10, (dbHL - fullScaleHL(freq, cal)) / 20);
  return Math.min(1, Math.max(0, amp));
}

/** Inverse of dbHLToAmplitude (for display / tests). */
export function amplitudeToDbHL(amplitude: number, freq: number, cal: Calibration = DEFAULT_CALIBRATION): number {
  return fullScaleHL(freq, cal) + 20 * Math.log10(amplitude);
}

/**
 * Highest level we will present at `freq`: a multiple of 5 dB that keeps HEADROOM_DB below full scale and never
 * exceeds SAFETY_MAX_HL. With the default calibration: 500 Hz 75, 1 kHz 80, 2 kHz 75, 4 kHz 70, 8 kHz 70 dB HL.
 */
export function maxTestLevel(freq: number, cal: Calibration = DEFAULT_CALIBRATION): number {
  const byDevice = Math.floor((fullScaleHL(freq, cal) - HEADROOM_DB) / 5) * 5;
  return Math.min(SAFETY_MAX_HL, byDevice);
}
