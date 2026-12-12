import {
  bandpass,
  clamp01,
  detrend,
  dominantFrequency,
  filtfilt,
  mean,
  median,
  resampleUniform,
  std,
} from './dsp';

/**
 * Camera photoplethysmography (PPG). With a fingertip over the lens (and the flash), each heartbeat briefly
 * fills the fingertip with blood, which absorbs more light → the frame gets slightly darker. We average the
 * R and G channels of each frame and recover the pulse from that tiny periodic change.
 *
 * Pipeline (pure, tested): variable-fps frames → uniform 30 Hz (linear interpolation) → moving-average detrend →
 * zero-phase Butterworth band-pass 0.7–3.5 Hz (42–210 bpm) → invert (systole = peak) →
 *   (1) peak detection with a refractory period → median inter-beat interval
 *   (2) spectral peak (Goertzel scan 40–200 bpm with harmonic support)
 * Accepted only when both methods agree within ±8 bpm and the signal-quality index is high enough.
 */

export interface PpgSample {
  /** Frame timestamp in ms. */
  t: number;
  /** Mean red (0–255) of the frame. */
  r: number;
  /** Mean green (0–255) of the frame. */
  g: number;
}

export const PPG_FS = 30;
export const BPM_MIN = 40;
export const BPM_MAX = 200;
/** Two independent estimates must agree within this many bpm. */
export const AGREE_TOL = 8;
/** Minimum signal-quality index (0–100) to report a heart rate. */
export const MIN_QUALITY = 50;
/** Shortest beat-to-beat interval accepted (s) → 200 bpm. */
export const REFRACTORY = 0.3;


export function methodsAgree(a: number | null, b: number | null, tol = AGREE_TOL): boolean {
  return a != null && b != null && Math.abs(a - b) <= tol;
}

/**
 * Systolic peak detector: local maxima over ±0.9·refractory, above zero, at least 35 % of the median peak
 * height, then a refractory pass keeping the larger of two peaks closer than `refractory` seconds.
 */
export function detectPeaks(x: ArrayLike<number>, fs: number, refractory = REFRACTORY): number[] {
  const n = x.length;
  const w = Math.max(1, Math.round(refractory * 0.9 * fs));
  const cand: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    const v = x[i];
    if (v <= 0 || v <= x[i - 1] || v < x[i + 1]) continue;
    let isMax = true;
    for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w) && isMax; j++) if (x[j] > v) isMax = false;
    if (isMax) cand.push(i);
  }
  if (!cand.length) return [];
  const thr = 0.35 * median(cand.map((i) => x[i]));
  const strong = cand.filter((i) => x[i] >= thr);
  const out: number[] = [];
  const minGap = refractory * fs;
  for (const i of strong) {
    const last = out[out.length - 1];
    if (last !== undefined && i - last < minGap) {
      if (x[i] > x[last]) out[out.length - 1] = i;
    } else out.push(i);
  }
  return out;
}

/** Inter-beat intervals (s) and heart rate from the median interval. */
export function bpmFromPeaks(peaks: number[], fs: number): { bpm: number | null; ibis: number[] } {
  const ibis: number[] = [];
  for (let i = 1; i < peaks.length; i++) ibis.push((peaks[i] - peaks[i - 1]) / fs);
  if (ibis.length < 3) return { bpm: null, ibis };
  return { bpm: 60 / median(ibis), ibis };
}

/**
 * Beat-morphology consistency (template matching SQI, cf. Orphanidou et al., IEEE JBHI 2015): mean Pearson
 * correlation of each beat with the average beat. Robust to irregular rhythm (AF keeps the shape), low for noise.
 */
export function templateCorrelation(x: ArrayLike<number>, peaks: number[]): number {
  if (peaks.length < 4) return 0;
  const ibi = median(peaks.slice(1).map((p, i) => p - peaks[i]));
  const before = Math.round(0.3 * ibi);
  const after = Math.round(0.6 * ibi);
  const len = before + after + 1;
  const beats: Float64Array[] = [];
  for (const p of peaks) {
    if (p - before < 0 || p + after >= x.length) continue;
    const seg = new Float64Array(len);
    for (let k = 0; k < len; k++) seg[k] = x[p - before + k];
    beats.push(seg);
  }
  if (beats.length < 3) return 0;
  const tpl = new Float64Array(len);
  for (const b of beats) for (let k = 0; k < len; k++) tpl[k] += b[k] / beats.length;
  const corr = (a: Float64Array, b: Float64Array) => {
    const ma = mean(a);
    const mb = mean(b);
    let num = 0;
    let da = 0;
    let db = 0;
    for (let k = 0; k < a.length; k++) {
      num += (a[k] - ma) * (b[k] - mb);
      da += (a[k] - ma) ** 2;
      db += (b[k] - mb) ** 2;
    }
    return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
  };
  return mean(beats.map((b) => corr(b, tpl)));
}

export interface Irregularity {
  /** Enough clean beats to judge the rhythm. */
  valid: boolean;
  irregular: boolean;
  /** RMSSD / mean IBI. */
  nRmssd: number;
  /** Coefficient of variation of IBIs. */
  cv: number;
  /** Fraction of successive IBI changes larger than 20 %. */
  pSd20: number;
  beats: number;
}

/**
 * Irregular-pulse screen from inter-beat intervals. Atrial fibrillation gives "irregularly irregular" beats:
 * high normalised RMSSD and many large successive changes. Thresholds follow smartphone/pulse AF studies
 * (Dash et al., Ann Biomed Eng 2009: nRMSSD > 0.1; McManus et al., Heart Rhythm 2013). Requiring BOTH a high
 * nRMSSD and > 30 % large successive changes keeps normal breathing-related variation (smooth) from triggering.
 * Intervals far from the median (missed/extra detections) are removed first; too many → not valid.
 */
export function rhythmIrregularity(ibis: number[]): Irregularity {
  const med = median(ibis);
  const clean = ibis.filter((v) => v > 0.6 * med && v < 1.6 * med);
  const base = { nRmssd: 0, cv: 0, pSd20: 0, beats: clean.length };
  if (clean.length < 12 || clean.length < 0.8 * ibis.length) return { valid: false, irregular: false, ...base };
  const m = mean(clean);
  let ss = 0;
  let big = 0;
  for (let i = 1; i < clean.length; i++) {
    const d = clean[i] - clean[i - 1];
    ss += d * d;
    if (Math.abs(d) / clean[i - 1] > 0.2) big++;
  }
  const nRmssd = Math.sqrt(ss / (clean.length - 1)) / m;
  const cv = std(clean) / m;
  const pSd20 = big / (clean.length - 1);
  return { valid: true, irregular: nRmssd > 0.1 && pSd20 > 0.3, nRmssd, cv, pSd20, beats: clean.length };
}

export interface ChannelAnalysis {
  bpm: number | null;
  bpmSpectral: number | null;
  bpmPeaks: number | null;
  agree: boolean;
  /** Signal-quality index 0–100. */
  quality: number;
  /** Filtered, inverted waveform at PPG_FS (for display). */
  waveform: Float64Array;
  peaks: number[];
  ibis: number[];
  /** Perfusion index, % (AC / DC). */
  perfusion: number;
  templateCorr: number;
  prominence: number;
  /** Beat shapes consistent enough to analyse the rhythm. */
  beatsReliable: boolean;
}

/** Band-limited, inverted pulse waveform at PPG_FS. */
export function ppgWaveform(tSec: number[], v: number[], fs = PPG_FS): { wave: Float64Array; raw: Float64Array } {
  const raw = resampleUniform(tSec, v, fs);
  const det = detrend(raw, Math.round(2 * fs));
  const bp = filtfilt(bandpass(0.7, 3.5, fs, 4), det);
  for (let i = 0; i < bp.length; i++) bp[i] = -bp[i];
  return { wave: bp, raw };
}

function analyseChannel(tSec: number[], v: number[], fingerLoss: number): ChannelAnalysis {
  const fs = PPG_FS;
  const { wave, raw } = ppgWaveform(tSec, v, fs);
  const empty: ChannelAnalysis = {
    bpm: null,
    bpmSpectral: null,
    bpmPeaks: null,
    agree: false,
    quality: 0,
    waveform: wave,
    peaks: [],
    ibis: [],
    perfusion: 0,
    templateCorr: 0,
    prominence: 0,
    beatsReliable: false,
  };
  if (wave.length < 6 * fs) return empty;

  const spec = dominantFrequency(wave, fs, BPM_MIN / 60, BPM_MAX / 60, {
    df: 0.5 / 60,
    halfWidth: 0.15,
    harmonicWeight: 0.5,
  });
  const bpmSpectral = spec.atEdge ? null : spec.freq * 60;
  const peaks = detectPeaks(wave, fs);
  const { bpm: bpmPeaks, ibis } = bpmFromPeaks(peaks, fs);
  const agree = methodsAgree(bpmSpectral, bpmPeaks);

  const dc = mean(raw);
  const perfusion = dc > 0 ? (100 * std(wave) * 2 * Math.SQRT2) / dc : 0;
  const templateCorr = templateCorrelation(wave, peaks);

  // Signal-quality index (0–100):
  //  • beat-shape consistency (template correlation) — noise aligned on its maxima rarely exceeds ~0.85,
  //    real pulses ≈ 0.9–0.97 even when the rhythm is irregular;
  //  • spectral peak prominence (peak / median power) — noise ≈ 5–10, clean pulse ≫ 100;
  //  • gates: too little pulsatile light (perfusion) and finger slips scale it down; disagreeing methods × 0.6.
  const tcScore = clamp01((templateCorr - 0.75) / 0.2);
  const promScore = clamp01((Math.log10(Math.max(1, spec.prominence)) - 1.15) / 0.85);
  const piFactor = perfusion < 0.02 ? 0 : perfusion < 0.05 ? (perfusion - 0.02) / 0.03 : perfusion > 15 ? 0.5 : 1;
  const lossFactor = Math.max(0, 1 - 0.15 * fingerLoss);
  const beatQuality = 100 * (0.5 * tcScore + 0.5 * promScore) * piFactor * lossFactor;
  const quality = Math.round(Math.min(100, Math.max(0, agree ? beatQuality : beatQuality * 0.6)));
  // Individual beats are trustworthy (for rhythm analysis) only when the shape is very consistent.
  const beatsReliable = beatQuality >= MIN_QUALITY && templateCorr >= 0.9;

  const bpm = agree && quality >= MIN_QUALITY ? (bpmSpectral! + bpmPeaks!) / 2 : null;
  return {
    bpm,
    bpmSpectral,
    bpmPeaks,
    agree,
    quality,
    waveform: wave,
    peaks,
    ibis,
    perfusion,
    templateCorr,
    prominence: spec.prominence,
    beatsReliable,
  };
}

export interface PpgEstimate extends ChannelAnalysis {
  channel: 'r' | 'g';
  rhythm: Irregularity;
  /** Irregular rhythm found on a recording whose individual beats are reliable. */
  irregular: boolean;
}

/**
 * Full analysis of a recording. Red usually carries the strongest signal through a fingertip, but with a bright
 * flash it can saturate at 255 — then green works better, so both are analysed and the better one is kept.
 */
export function analysePpg(samples: PpgSample[], opts: { fingerLossEvents?: number } = {}): PpgEstimate {
  const loss = opts.fingerLossEvents ?? 0;
  const tSec = samples.map((s) => s.t / 1000);
  const red = analyseChannel(
    tSec,
    samples.map((s) => s.r),
    loss,
  );
  const green = analyseChannel(
    tSec,
    samples.map((s) => s.g),
    loss,
  );
  const best = green.quality > red.quality ? { ...green, channel: 'g' as const } : { ...red, channel: 'r' as const };
  const rhythm = rhythmIrregularity(best.ibis);
  return { ...best, rhythm, irregular: best.beatsReliable && rhythm.valid && rhythm.irregular };
}
