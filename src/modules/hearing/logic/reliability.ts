/**
 * Response classification and reliability.
 *
 * Self-administered tests are only as good as the responses. We measure two kinds of "false positive":
 * - catch trials (~15% of trials play no sound): any press is a false alarm;
 * - anticipations: presses before the tone could physically have been heard.
 * Guessing makes thresholds look BETTER than they are, so a normal-looking result with many false alarms must not
 * reassure anyone → "inconclusive". (A loss found despite false alarms is likely real — see triage.ts.)
 */
import { TIMING } from './constants';
import { toneDurationMs } from './tone';

export interface ResponseStats {
  toneTrials: number;
  catchTrials: number;
  catchFalseAlarms: number;
  earlyPresses: number;
}

export type PressKind = 'early' | 'hit' | 'late' | 'false-alarm';

/**
 * Classify a press made `pressMs` after the listening window opened.
 * `latencyMs` = estimated audio output latency (Bluetooth earphones can add 150–300 ms).
 */
export function classifyPress(kind: 'tone' | 'catch', onsetMs: number, pressMs: number, latencyMs = 0): PressKind {
  if (kind === 'catch') return 'false-alarm';
  const sinceTone = pressMs - onsetMs - latencyMs;
  if (sinceTone < TIMING.minReactionMs) return 'early';
  if (sinceTone <= toneDurationMs() + TIMING.graceMs) return 'hit';
  return 'late';
}

/** How long the listening window stays open for a trial with this onset (identical for tone and catch trials). */
export function trialWindowMs(onsetMs: number, latencyMs = 0): number {
  return onsetMs + latencyMs + toneDurationMs() + TIMING.graceMs;
}

export type ReliabilityLevel = 'good' | 'fair' | 'poor';

export interface Reliability {
  level: ReliabilityLevel;
  /** Catch-trial false-alarm rate, 0..1. */
  fpRate: number;
  /** Anticipation rate (early presses per tone trial), 0..1. */
  anticipationRate: number;
  /** 0..1, higher is better: 1 − the worse of the two rates. */
  index: number;
}

/**
 * Thresholds (chosen to be tolerant of honest mistakes but to catch random tapping):
 * - poor: > 1/3 of catch trials answered (with ≥ 3 catch trials; with fewer, 2 false alarms), or > 30%
 *   anticipations, or the 1 kHz re-test differs by ≥ 20 dB;
 * - fair: > 15% false alarms or anticipations, or re-test differs by > 10 dB (clinical tolerance is ±5–10 dB);
 * - otherwise good.
 */
export function assessReliability(stats: ResponseStats, retestDiff: number | null = null): Reliability {
  const fpRate = stats.catchTrials > 0 ? stats.catchFalseAlarms / stats.catchTrials : 0;
  const anticipationRate = stats.toneTrials > 0 ? Math.min(1, stats.earlyPresses / stats.toneTrials) : 0;
  const index = Math.round((1 - Math.max(fpRate, anticipationRate)) * 100) / 100;

  const poor =
    (stats.catchTrials >= 3 ? fpRate > 1 / 3 : stats.catchFalseAlarms >= 2) ||
    anticipationRate > 0.3 ||
    (retestDiff !== null && retestDiff >= 20);
  const fair = fpRate > 0.15 || anticipationRate > 0.15 || (retestDiff !== null && retestDiff > 10);

  return { level: poor ? 'poor' : fair ? 'fair' : 'good', fpRate, anticipationRate, index };
}
