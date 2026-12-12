import { mulberry32 } from '../../color/logic/prng';
import type { PpgSample } from './ppg';

/** Synthetic signals for unit tests (not used by the app at runtime). Deterministic via seed. */

export function gaussian(rnd: () => number): number {
  const u = Math.max(1e-12, rnd());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
}

/** Beat onset times (s) for a duration, given an inter-beat-interval generator. */
export function beatTimes(duration: number, nextIbi: (k: number) => number): number[] {
  const out: number[] = [];
  let t = 0.2;
  for (let k = 0; t < duration + 1; k++) {
    out.push(t);
    t += nextIbi(k);
  }
  return out;
}

export interface PpgSynthOptions {
  beats: number[];
  duration: number;
  fps?: number;
  /** Uniform timestamp jitter, ± ms. */
  jitterMs?: number;
  /** Probability that a frame is dropped (variable fps). */
  dropProb?: number;
  /** Gaussian noise σ in 8-bit units. */
  noise?: number;
  /** Pulse amplitude in 8-bit units. */
  ac?: number;
  seed?: number;
}

/** Fingertip PPG brightness: systolic + dicrotic bumps darken the frame; slow baseline wander; sensor noise. */
export function synthPpg(o: PpgSynthOptions): PpgSample[] {
  const rnd = mulberry32(o.seed ?? 1);
  const fps = o.fps ?? 30;
  const ac = o.ac ?? 1.5;
  const noise = o.noise ?? 0.2;
  const out: PpgSample[] = [];
  let bi = 0;
  for (let i = 0; i * (1 / fps) < o.duration; i++) {
    if (rnd() < (o.dropProb ?? 0)) continue;
    const t = i / fps + ((o.jitterMs ?? 0) / 1000) * (2 * rnd() - 1);
    while (bi < o.beats.length - 1 && o.beats[bi + 1] <= t) bi++;
    let pulse = 0;
    for (let k = Math.max(0, bi - 2); k <= bi; k++) {
      const d = t - o.beats[k];
      if (d < 0) continue;
      pulse += Math.exp(-(((d - 0.12) / 0.06) ** 2)) + 0.4 * Math.exp(-(((d - 0.32) / 0.08) ** 2));
    }
    const wander = 3 * Math.sin(2 * Math.PI * 0.15 * t) + 0.8 * t;
    out.push({
      t: t * 1000,
      r: 200 - ac * pulse + wander + noise * gaussian(rnd),
      g: 60 - 0.6 * ac * pulse + 0.3 * wander + noise * gaussian(rnd),
    });
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

/** Pure sensor noise with drift (no finger pulse). */
export function synthNoise(duration: number, seed = 3, fps = 30): PpgSample[] {
  const rnd = mulberry32(seed);
  const out: PpgSample[] = [];
  for (let i = 0; i < duration * fps; i++) {
    const t = i / fps;
    out.push({ t: t * 1000, r: 180 + 2 * gaussian(rnd) + 0.5 * t, g: 50 + 2 * gaussian(rnd) });
  }
  return out;
}
