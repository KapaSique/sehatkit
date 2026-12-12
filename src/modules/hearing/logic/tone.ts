/**
 * Pulsed pure-tone stimulus definition.
 * Pulsed (rather than steady) tones are easier to notice for people with tinnitus and are standard in automated
 * audiometry. Each pulse has raised-cosine (Hann) on/off ramps so there are no audible clicks: an abrupt onset
 * spreads energy to other frequencies and could be heard even when the test frequency is not.
 */

export interface ToneSpec {
  pulses: number;
  pulseMs: number;
  gapMs: number;
  rampMs: number;
}

export const TONE: ToneSpec = { pulses: 3, pulseMs: 220, gapMs: 180, rampMs: 20 };

/** Total duration of one pulsed tone (first onset to last offset), ms. Default: 3·220 + 2·180 = 1020 ms. */
export function toneDurationMs(spec: ToneSpec = TONE): number {
  return spec.pulses * spec.pulseMs + (spec.pulses - 1) * spec.gapMs;
}

/** Start time of every pulse relative to the tone onset, ms. */
export function pulseStarts(spec: ToneSpec = TONE): number[] {
  return Array.from({ length: spec.pulses }, (_, i) => i * (spec.pulseMs + spec.gapMs));
}

/**
 * Raised-cosine ramp from 0 to 1 with `n` points: 0.5·(1 − cos(π·i/(n−1))).
 * Used as an AudioParam value curve (scaled by the tone amplitude); reverse it for the off-ramp.
 */
export function raisedCosineRamp(n: number): number[] {
  const len = Math.max(2, Math.floor(n));
  return Array.from({ length: len }, (_, i) => 0.5 * (1 - Math.cos((Math.PI * i) / (len - 1))));
}
