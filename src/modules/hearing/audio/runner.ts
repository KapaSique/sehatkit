/**
 * Runs one listening window: schedules the tone (or nothing, for a catch trial), collects presses, resolves with the
 * response. Press timing uses performance.now(); tone onset is scheduled on the AudioContext clock at the same
 * instant, so both share one time origin.
 */
import { TIMING } from '../logic/constants';
import type { PlannedTrial, TrialResponse } from '../logic/procedure';
import { classifyPress, trialWindowMs } from '../logic/reliability';
import type { ToneEngine } from './engine';

interface Active {
  trial: PlannedTrial;
  t0: number;
  latency: number;
  early: number;
  responded: boolean;
  timer: number;
  resolve: (r: TrialResponse | null) => void;
}

/** Presses closer together than this are one press (pointerdown + click + key repeat). */
const DEBOUNCE_MS = 250;

export class TrialRunner {
  private engine: ToneEngine;
  private active: Active | null = null;
  private lastPress = -Infinity;

  constructor(engine: ToneEngine) {
    this.engine = engine;
  }

  /** Resolves with the response, or null if the trial was cancelled (pause / leave) — then it is not recorded. */
  run(trial: PlannedTrial): Promise<TrialResponse | null> {
    this.cancel();
    return new Promise((resolve) => {
      const latency = this.engine.latencyMs();
      const t0 = performance.now();
      if (trial.kind === 'tone') {
        this.engine.playTone({ freq: trial.freq, dbHL: trial.level, route: trial.ear, delayMs: trial.onsetMs });
      }
      const a: Active = { trial, t0, latency, early: 0, responded: false, timer: 0, resolve };
      a.timer = window.setTimeout(() => this.finish(a, false), trialWindowMs(trial.onsetMs, latency));
      this.active = a;
    });
  }

  /** The user tapped / pressed Space. Feedback is identical whatever the trial type, so nothing is revealed. */
  press(now = performance.now()): void {
    if (now - this.lastPress < DEBOUNCE_MS) return;
    this.lastPress = now;
    const a = this.active;
    if (!a || a.responded) return;
    const kind = classifyPress(a.trial.kind, a.trial.onsetMs, now - a.t0, a.latency);
    if (kind === 'early') {
      a.early++;
      return;
    }
    if (kind === 'late') return;
    a.responded = true;
    window.clearTimeout(a.timer);
    a.timer = window.setTimeout(() => this.finish(a, true), TIMING.holdAfterResponseMs);
  }

  private finish(a: Active, heard: boolean): void {
    if (this.active !== a) return;
    window.clearTimeout(a.timer);
    this.active = null;
    a.resolve({ heard, earlyPresses: a.early });
  }

  cancel(): void {
    const a = this.active;
    if (!a) return;
    window.clearTimeout(a.timer);
    this.active = null;
    this.engine.stopAll();
    a.resolve(null);
  }
}

export const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
