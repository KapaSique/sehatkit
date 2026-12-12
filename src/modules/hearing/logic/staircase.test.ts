import { describe, expect, it } from 'vitest';
import { ScreenItem, Staircase } from './staircase';

/** Run a staircase against a deterministic listener who hears every tone at or above `threshold`. */
function runIdeal(threshold: number, cfg = {}) {
  const s = new Staircase(cfg);
  const levels: number[] = [];
  while (!s.done) {
    levels.push(s.level);
    s.respond(s.level >= threshold);
  }
  return { s, levels };
}

describe('modified Hughson–Westlake staircase', () => {
  it('follows down-10 / up-5 with familiarisation from 40 dB (scripted)', () => {
    const { s, levels } = runIdeal(25);
    // 40 heard → 30 heard → 20 miss → 25 heard (asc #1) → 15 miss → 20 miss → 25 heard (asc #2) → threshold 25
    expect(levels).toEqual([40, 30, 20, 25, 15, 20, 25]);
    expect(s.result).toEqual({ threshold: 25, noResponse: false, converged: true, trials: 7 });
  });

  it('familiarisation climbs in 20 dB steps when the start level is not heard', () => {
    const { levels, s } = runIdeal(55);
    expect(levels.slice(0, 3)).toEqual([40, 60, 50]);
    expect(s.result?.threshold).toBe(55);
  });

  it('finds every true threshold within one 5 dB step (estimate in [T, T+5))', () => {
    for (let t = -8; t <= 78; t += 3) {
      const { s } = runIdeal(t);
      const r = s.result!;
      expect(r.noResponse).toBe(false);
      expect(r.threshold).toBeGreaterThanOrEqual(Math.max(-10, t));
      expect(r.threshold).toBeLessThan(Math.max(-10, t) + 5);
      expect(r.trials).toBeLessThanOrEqual(16);
    }
  });

  it('reports "no response" after two misses at the maximum safe level', () => {
    const { s, levels } = runIdeal(200, { max: 70 });
    expect(levels).toEqual([40, 60, 70, 70]);
    expect(s.result).toMatchObject({ threshold: 70, noResponse: true, converged: true });
  });

  it('stops at the floor after two responses there', () => {
    const { s } = runIdeal(-50);
    expect(s.result).toMatchObject({ threshold: -10, noResponse: false, converged: true });
  });

  it('caps the number of presentations and still returns an estimate', () => {
    // An inconsistent listener: alternates heard / missed regardless of level, so no level is ever confirmed twice.
    const s = new Staircase({ maxTrials: 10 });
    let i = 0;
    while (!s.done) s.respond(i++ % 2 === 0);
    expect(s.trials).toBeLessThanOrEqual(10);
    expect(s.result?.converged).toBe(false);
    expect(Number.isFinite(s.result!.threshold)).toBe(true);
  });

  it('requires ≥ 2 responses on ASCENDING runs — descending hits do not count', () => {
    const s = new Staircase();
    s.respond(true); // 40 (familiarisation hit)
    s.respond(true); // 30 descending hit
    expect(s.done).toBe(false);
    expect(s.history.every((h) => !h.ascending)).toBe(true);
  });

  it('ignores responses after it has finished', () => {
    const { s } = runIdeal(25);
    const before = s.result;
    s.respond(true);
    expect(s.result).toBe(before);
  });
});

describe('quick-screen item (2 of up to 3)', () => {
  it('passes with two responses in two presentations', () => {
    const it2 = new ScreenItem(25);
    it2.respond(true);
    it2.respond(true);
    expect(it2.done && it2.passed).toBe(true);
  });

  it('needs a third presentation when the first two disagree', () => {
    const a = new ScreenItem(25);
    a.respond(false);
    a.respond(true);
    expect(a.done).toBe(false);
    a.respond(true);
    expect(a.passed).toBe(true);

    const b = new ScreenItem(25);
    b.respond(true);
    b.respond(false);
    b.respond(false);
    expect(b.done).toBe(true);
    expect(b.passed).toBe(false);
  });

  it('fails after two misses', () => {
    const c = new ScreenItem(25);
    c.respond(false);
    c.respond(false);
    expect(c.done && !c.passed).toBe(true);
  });
});
