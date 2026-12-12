import {
  autocorrPeriod,
  butterworth,
  detrend,
  dominantFrequency,
  filtfilt,
  median,
  movingAverage,
  resampleUniform,
  std,
} from '../../pulse/logic/dsp';

/**
 * Auto mode: breathing rate from the phone's accelerometer while it lies on the child's belly.
 * Each breath lifts and tilts the phone a little, which changes how gravity projects onto the x/y/z axes.
 *
 * Pipeline: light smoothing (anti-alias) → uniform 20 Hz → 8 s moving-average detrend → zero-phase Butterworth
 * band-pass 0.2–1.5 Hz (12–90 breaths/min) per axis → principal component of the 3 axes (direction of largest
 * breathing motion, found by power iteration) → rate by two methods: spectral peak and autocorrelation period.
 * Quality checks reject motion artefacts (handling, crying), signals too weak to trust and disagreeing methods;
 * then the app asks the user to count by tapping (the reference method) instead.
 */

export interface MotionSample {
  /** ms */
  t: number;
  /** accelerationIncludingGravity, m/s² */
  x: number;
  y: number;
  z: number;
}

export const ACC_FS = 20;
export const BR_LO_HZ = 0.2;
export const BR_HI_HZ = 1.5;
/** Band-passed principal-axis motion below this (m/s², RMS) is too weak to trust. */
export const MIN_AMPLITUDE = 0.01;
/** More than this share of samples with jolts → motion artefact. */
export const MAX_MOTION_FRACTION = 0.08;

export type AccQuality = 'good' | 'motion' | 'weak' | 'unclear' | 'short';

export interface BreathEstimate {
  rate: number | null;
  spectralRate: number | null;
  acfRate: number | null;
  quality: AccQuality;
  amplitude: number;
  motionFraction: number;
  waveform: Float64Array;
}

/**
 * Share of samples disturbed by movement: total acceleration far from its median (|a| ≈ g at rest; breathing tilt
 * barely changes it) or a sudden jump on any axis between consecutive samples.
 */
export function motionFraction(s: MotionSample[]): number {
  if (s.length < 2) return 0;
  const mag = s.map((p) => Math.hypot(p.x, p.y, p.z));
  const med = median(mag);
  let bad = 0;
  for (let i = 0; i < s.length; i++) {
    const jump =
      i > 0 &&
      Math.max(Math.abs(s[i].x - s[i - 1].x), Math.abs(s[i].y - s[i - 1].y), Math.abs(s[i].z - s[i - 1].z)) > 0.6;
    if (Math.abs(mag[i] - med) > 0.8 || jump) bad++;
  }
  return bad / s.length;
}

/** Projection of 3 zero-mean signals onto their principal axis (largest variance), via power iteration. */
export function principalComponent(axes: Float64Array[]): Float64Array {
  const n = axes[0].length;
  const c = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++)
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) c[a * 3 + b] += axes[a][i] * axes[b][i];
  let v = [1, 1, 1];
  for (let it = 0; it < 60; it++) {
    const w = [0, 1, 2].map((a) => c[a * 3] * v[0] + c[a * 3 + 1] * v[1] + c[a * 3 + 2] * v[2]);
    const norm = Math.hypot(w[0], w[1], w[2]);
    if (norm === 0) break;
    v = w.map((x) => x / norm);
  }
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = v[0] * axes[0][i] + v[1] * axes[1][i] + v[2] * axes[2][i];
  return out;
}

/** Band-passed principal breathing motion at ACC_FS (also used for the live wave). */
export function breathWaveform(s: MotionSample[]): Float64Array {
  if (s.length < 4) return new Float64Array(0);
  const fs = ACC_FS;
  const t = s.map((p) => p.t / 1000);
  const sections = [...butterworth('highpass', 2, BR_LO_HZ, fs), ...butterworth('lowpass', 4, BR_HI_HZ, fs)];
  const axes = (['x', 'y', 'z'] as const).map((k) => {
    const smooth = movingAverage(
      s.map((p) => p[k]),
      3,
    );
    const u = resampleUniform(t, smooth, fs);
    return filtfilt(sections, detrend(u, 8 * fs), 4 * fs);
  });
  return principalComponent(axes);
}

export function estimateBreathRate(s: MotionSample[]): BreathEstimate {
  const fs = ACC_FS;
  const mf = motionFraction(s);
  const duration = s.length > 1 ? (s[s.length - 1].t - s[0].t) / 1000 : 0;
  const wave = breathWaveform(s);
  const empty = { rate: null, spectralRate: null, acfRate: null, amplitude: std(wave), motionFraction: mf, waveform: wave };
  if (duration < 20) return { ...empty, quality: 'short' };

  const spec = dominantFrequency(wave, fs, BR_LO_HZ, BR_HI_HZ, { df: 0.005, halfWidth: 0.05 });
  const acf = autocorrPeriod(wave, fs, 1 / BR_HI_HZ, 1 / BR_LO_HZ);
  const spectralRate = spec.atEdge ? null : spec.freq * 60;
  const acfRate = acf && acf.r > 0.2 ? 60 / acf.period : null;
  const agree =
    spectralRate != null && acfRate != null && Math.abs(spectralRate - acfRate) <= Math.max(3, 0.12 * spectralRate);
  const amplitude = std(wave);

  let quality: AccQuality = 'good';
  if (mf > MAX_MOTION_FRACTION) quality = 'motion';
  else if (amplitude < MIN_AMPLITUDE) quality = 'weak';
  else if (!agree || spec.prominence < 8 || (acf?.r ?? 0) < 0.3) quality = 'unclear';

  return {
    rate: quality === 'good' ? Math.round((spectralRate! + acfRate!) / 2) : null,
    spectralRate,
    acfRate,
    quality,
    amplitude,
    motionFraction: mf,
    waveform: wave,
  };
}
