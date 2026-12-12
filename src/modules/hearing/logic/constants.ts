/**
 * Shared constants for the hearing screen. Pure data — no browser APIs — so all logic is unit-testable.
 */

/** Physical ear. Never mirrored in right-to-left languages. */
export type Ear = 'L' | 'R';

export const otherEar = (e: Ear): Ear => (e === 'L' ? 'R' : 'L');

/** Ear tested first. Clinical practice starts with the better ear; we do not know it yet, so we use the right. */
export const FIRST_EAR: Ear = 'R';

/** Frequencies shown on the audiogram and used, in this order, for compact metric encoding. */
export const AUDIOGRAM_FREQS = [500, 1000, 2000, 4000, 8000] as const;

/**
 * Full-check order per ear (ASHA 2005 manual pure-tone audiometry guideline: start at 1 kHz, go up through the
 * high frequencies, then test the low frequency). 8 kHz is optional.
 */
export const FULL_ORDER = [1000, 2000, 4000, 500];
export const FULL_ORDER_8K = [1000, 2000, 4000, 8000, 500];

/** Quick screen frequencies (school / community screening protocols use 1, 2 and 4 kHz). */
export const QUICK_FREQS = [1000, 2000, 4000];

/**
 * Quick screen presentation level, dB HL (estimated). Screening protocols use 20–25 dB HL; we take 25 because
 * phones in real rooms have more background noise than a sound booth.
 */
export const QUICK_LEVEL_HL = 25;

/** WHO (World Report on Hearing, 2021) 4-frequency pure-tone average uses 0.5, 1, 2 and 4 kHz. */
export const PTA_FREQS = [500, 1000, 2000, 4000];

/** Upper limit of normal hearing (WHO 2021: < 20 dB HL in the better ear). */
export const NORMAL_LIMIT_HL = 20;

/** Level used for the reference "can you hear it?" tone and the left/right check (clearly audible, not loud). */
export const REFERENCE_LEVEL_HL = 60;

/** Level of the practice trial (well above normal threshold, so everyone with usable hearing hears it). */
export const PRACTICE_LEVEL_HL = 50;
export const PRACTICE_RETRY_LEVEL_HL = 70;

/**
 * Trial timing, milliseconds.
 * - The listening window opens; the tone starts after a random delay (onset jitter) so the user cannot predict it.
 * - A press at least `minReactionMs` after the tone reached the ear and before `graceMs` after it ended is a "hit".
 * - Earlier presses are anticipations (counted against reliability).
 */
export const TIMING = {
  minOnsetMs: 300,
  maxOnsetMs: 1300,
  /** Fastest plausible human reaction to a sound (simple reaction time is ~150–200 ms). */
  minReactionMs: 150,
  /** How long after the tone ends a response still counts. */
  graceMs: 900,
  /** Short pause after a response before the next trial, so the tap feedback can be seen. */
  holdAfterResponseMs: 300,
  /** Random silent gap between trials. */
  itiMinMs: 600,
  itiMaxMs: 1200,
} as const;

/** Share of trials that are silent "catch" trials (used to measure false alarms). */
export const CATCH_RATE = 0.15;
/** Minimum number of catch trials per test, so the false-alarm rate is based on something. */
export const MIN_CATCH_TRIALS = 3;
