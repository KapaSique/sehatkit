/**
 * Ambient-noise estimate from the phone microphone (optional step).
 *
 * The microphone is not calibrated either. Typical phone MEMS microphones have a sensitivity of about
 * −26 dBFS at 94 dB SPL (1 Pa), so  dB SPL ≈ dBFS + 120. Browsers may still apply some automatic gain even when we
 * ask them not to, which would make a quiet room look noisier — the only effect is an extra "move somewhere quieter"
 * hint, never a false reassurance. A 250 Hz high-pass filter (applied in the audio graph) removes rumble that
 * barely masks the 1–4 kHz test tones, roughly like A-weighting does.
 *
 * Guidance: screening audiometry outside a booth needs a quiet room — roughly ≤ 45 dB(A) is good; above ~55 dB(A)
 * (normal conversation is ~60) soft tones at 20–25 dB HL get masked.
 */

/** Assumed microphone sensitivity, dBFS for 94 dB SPL. */
export const MIC_SENSITIVITY_DBFS = -26;
const FLOOR_DB = -120;

/** RMS level of a block of samples in dBFS (full-scale sine = −3 dBFS, full-scale square = 0). */
export function rmsDbfs(samples: ArrayLike<number>): number {
  if (!samples.length) return FLOOR_DB;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return rms > 0 ? Math.max(FLOOR_DB, 20 * Math.log10(rms)) : FLOOR_DB;
}

/** Energy (power) average of dB levels, like an Leq: 10·log10(mean(10^(L/10))). */
export function energyAverageDb(levels: number[]): number {
  if (!levels.length) return FLOOR_DB;
  const mean = levels.reduce((s, l) => s + Math.pow(10, l / 10), 0) / levels.length;
  return 10 * Math.log10(mean);
}

export function dbfsToSpl(dbfs: number, sensitivity = MIC_SENSITIVITY_DBFS): number {
  return dbfs - sensitivity + 94;
}

export type NoiseLevel = 'quiet' | 'ok' | 'loud';

export function classifyNoise(spl: number): NoiseLevel {
  if (spl < 45) return 'quiet';
  if (spl < 55) return 'ok';
  return 'loud';
}
