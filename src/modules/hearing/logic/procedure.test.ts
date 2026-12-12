import { describe, expect, it } from 'vitest';
import { TIMING, type Ear } from './constants';
import {
  createFullProcedure,
  createQuickProcedure,
  fullResults,
  quickResults,
  type PlannedTrial,
  type TestProcedure,
} from './procedure';
import { mulberry32, type Rng } from './rng';
import type { AdaptiveItem } from './staircase';

/** Virtual listener: true thresholds per ear/frequency, optional false-alarm probability on silent trials. */
function simulate<T extends AdaptiveItem>(
  proc: TestProcedure<T>,
  truth: Record<Ear, Record<number, number>>,
  opts: { faProb?: number; rng?: Rng; earlyProb?: number } = {},
) {
  const rng = opts.rng ?? mulberry32(99);
  const trials: PlannedTrial[] = [];
  for (let guard = 0; guard < 2000; guard++) {
    const t = proc.next();
    if (!t) break;
    trials.push(t);
    const early = rng() < (opts.earlyProb ?? 0) ? 1 : 0;
    if (t.kind === 'catch') proc.record({ heard: rng() < (opts.faProb ?? 0), earlyPresses: early });
    else proc.record({ heard: t.level >= truth[t.ear][t.freq], earlyPresses: early });
  }
  return trials;
}

const flat = (db: number) => ({ 500: db, 1000: db, 2000: db, 4000: db, 8000: db });

describe('full procedure', () => {
  it('estimates every threshold within 5 dB for a consistent listener', () => {
    const truth = { R: { 500: 10, 1000: 15, 2000: 22, 4000: 43, 8000: 30 }, L: { 500: 0, 1000: 5, 2000: 12, 4000: 18, 8000: 27 } };
    const proc = createFullProcedure({ rng: mulberry32(1), include8k: true });
    simulate(proc, truth);
    const res = fullResults(proc);
    for (const ear of ['R', 'L'] as Ear[]) {
      for (const f of [500, 1000, 2000, 4000, 8000]) {
        const p = res[ear][f];
        expect(p, `${ear}${f}`).toBeDefined();
        expect(p.t).toBeGreaterThanOrEqual(truth[ear][f as 500]);
        expect(p.t).toBeLessThan(truth[ear][f as 500] + 5);
      }
    }
    expect(res.retestDiff).toBe(0);
  });

  it('tests the right ear first, 1 kHz first, with a 1 kHz re-test before switching ears', () => {
    const proc = createFullProcedure({ rng: mulberry32(2) });
    expect(proc.conditions.map((c) => `${c.ear}${c.freq}${c.retest ? 'r' : ''}`)).toEqual([
      'R1000', 'R2000', 'R4000', 'R500', 'R1000r', 'L1000', 'L2000', 'L4000', 'L500',
    ]);
  });

  it('mixes in ~15% silent catch trials, never two in a row, at least 3 in total', () => {
    const proc = createFullProcedure({ rng: mulberry32(3) });
    const trials = simulate(proc, { R: flat(20), L: flat(20) });
    const catches = trials.filter((t) => t.kind === 'catch').length;
    expect(catches).toBeGreaterThanOrEqual(3);
    expect(catches / trials.length).toBeGreaterThan(0.05);
    expect(catches / trials.length).toBeLessThan(0.3);
    // Catch trials appended at the end (top-up) may follow each other; inside the test they never do.
    const body = trials.slice(0, trials.length - 3);
    for (let i = 1; i < body.length; i++) expect(body[i].kind === 'catch' && body[i - 1].kind === 'catch').toBe(false);
    expect(proc.stats.catchTrials).toBe(catches);
  });

  it('draws onset jitter inside the allowed window', () => {
    const proc = createFullProcedure({ rng: mulberry32(4) });
    const trials = simulate(proc, { R: flat(10), L: flat(10) });
    for (const t of trials) {
      expect(t.onsetMs).toBeGreaterThanOrEqual(TIMING.minOnsetMs);
      expect(t.onsetMs).toBeLessThanOrEqual(TIMING.maxOnsetMs);
    }
    expect(new Set(trials.map((t) => t.onsetMs)).size).toBeGreaterThan(5);
  });

  it('is deterministic for a given seed', () => {
    const a = simulate(createFullProcedure({ rng: mulberry32(7) }), { R: flat(30), L: flat(10) });
    const b = simulate(createFullProcedure({ rng: mulberry32(7) }), { R: flat(30), L: flat(10) });
    expect(a).toEqual(b);
  });

  it('next() is idempotent until record() (an interrupted trial is presented again)', () => {
    const proc = createFullProcedure({ rng: mulberry32(5) });
    const t1 = proc.next();
    expect(proc.next()).toBe(t1);
    proc.record({ heard: true, earlyPresses: 0 });
    expect(proc.next()).not.toBe(t1);
  });

  it('marks "no response" at the safe maximum for a deaf ear and stays within the trial budget', () => {
    const proc = createFullProcedure({ rng: mulberry32(6) });
    const trials = simulate(proc, { R: flat(10), L: flat(500) });
    const res = fullResults(proc);
    expect(res.L[1000]).toMatchObject({ t: 80, nr: true });
    expect(res.L[4000]).toMatchObject({ t: 70, nr: true });
    expect(trials.length).toBeLessThan(120);
  });

  it('counts false alarms on catch trials', () => {
    const proc = createFullProcedure({ rng: mulberry32(8) });
    simulate(proc, { R: flat(10), L: flat(10) }, { faProb: 1 });
    expect(proc.stats.catchFalseAlarms).toBe(proc.stats.catchTrials);
  });

  it('reports progress per ear', () => {
    const proc = createFullProcedure({ rng: mulberry32(9) });
    expect(proc.progress()).toMatchObject({ ear: 'R', freq: 1000, index: 0, fraction: 0 });
    expect(proc.earProgress()).toEqual({ n: 1, total: 5 });
    expect(proc.upcoming()).toEqual({ ear: 'R', freq: 1000 });
  });
});

describe('quick procedure', () => {
  it('passes a normal listener in 2 presentations per frequency', () => {
    const proc = createQuickProcedure({ rng: mulberry32(10) });
    const trials = simulate(proc, { R: flat(10), L: flat(10) });
    const res = quickResults(proc);
    expect(res).toEqual({ R: { 1000: true, 2000: true, 4000: true }, L: { 1000: true, 2000: true, 4000: true } });
    expect(trials.filter((t) => t.kind === 'tone')).toHaveLength(12);
    expect(trials.every((t) => t.kind === 'catch' || t.level === 25)).toBe(true);
  });

  it('fails frequencies above the screening level', () => {
    const proc = createQuickProcedure({ rng: mulberry32(11) });
    simulate(proc, { R: flat(10), L: { ...flat(10), 4000: 40 } });
    expect(quickResults(proc).L).toEqual({ 1000: true, 2000: true, 4000: false });
    expect(proc.finished).toBe(true);
  });
});
