import { describe, expect, it } from 'vitest';
import { buildNearResult } from '../near/result';
import type { EyeAcuity } from './staircase';
import {
  closerStart,
  combineCloser,
  logMARAtDistance,
  needsCloserRetest,
  pinholeImproves,
  readersOutlook,
  triageDistance,
  triageNear,
} from './triage';

const eye = (logMAR: number, extra: Partial<EyeAcuity> = {}): EyeAcuity => ({
  logMAR,
  worse: false,
  capped: false,
  ...extra,
});
const cantSee = eye(1, { worse: true });

describe('distance triage (WHO ICD-11 categories)', () => {
  const d = (r: EyeAcuity, l: EyeAcuity, more: { age?: number; calibrated?: boolean } = {}) =>
    triageDistance({ right: r, left: l, calibrated: more.calibrated ?? true, age: more.age });

  it('pass when both eyes 6/7.5 or better', () => {
    const t = d(eye(0.1), eye(0));
    expect(t.status).toBe('pass');
    expect(t.summary).toBe('result.pass');
    expect(t.advice).toContain('advice.pass');
  });

  it('monitor for 6/9.5 – 6/12 in the worse eye', () => {
    expect(d(eye(0.2), eye(0.1)).status).toBe('monitor');
    expect(d(eye(0.3), eye(0.2)).status).toBe('monitor');
  });

  it('6/12 exactly is not "worse than 6/12"', () => {
    expect(d(eye(0.3), eye(0.3)).status).toBe('monitor');
  });

  it('refer when any eye is worse than 6/12', () => {
    const t = d(eye(0.4), eye(0.3));
    expect(t.status).toBe('refer');
    expect(t.summary).toBe('result.refer');
  });

  it('refer for a 2-line difference between eyes even if both are good', () => {
    const t = d(eye(0.2), eye(0));
    expect(t.status).toBe('refer');
    expect(t.summary).toBe('result.diff');
    expect(t.advice).toContain('advice.diff');
  });

  it('tells an adult what to do about the weaker eye, and keeps the lazy-eye advice for children', () => {
    expect(d(eye(0), eye(0.2), { age: 30 }).advice).toEqual(['advice.diffAdult']);
    expect(d(eye(0), eye(0.2), { age: 10 }).advice).toEqual(['advice.diff']);
  });

  it('1-line difference is not referred', () => {
    expect(d(eye(0.1), eye(0)).status).toBe('pass');
  });

  it('urgent only when the BETTER eye is worse than 6/60', () => {
    expect(d(cantSee, cantSee).status).toBe('urgent');
    const oneEye = d(cantSee, eye(0));
    expect(oneEye.status).toBe('refer');
    expect(oneEye.advice).toContain('advice.diff');
  });

  it('6/60 in both eyes is moderate impairment → refer, not urgent', () => {
    expect(d(eye(1), eye(1)).status).toBe('refer');
  });

  it('stricter cut-off for children under 6', () => {
    const t = d(eye(0.2), eye(0.2), { age: 4 });
    expect(t.status).toBe('refer');
    expect(t.summary).toBe('result.child');
    expect(d(eye(0.1), eye(0.1), { age: 4 }).status).toBe('pass');
    expect(d(eye(0.2), eye(0.2), { age: 30 }).status).toBe('monitor');
  });

  it('uncalibrated screen is at least monitor, with a note', () => {
    const t = d(eye(0), eye(0), { calibrated: false });
    expect(t.status).toBe('monitor');
    expect(t.summary).toBe('result.notCalibrated');
    expect(t.advice).toContain('advice.notCalibrated');
    expect(d(eye(0.5), eye(0), { calibrated: false }).status).toBe('refer');
  });

  it('screen too coarse to show the decisive letters → inconclusive', () => {
    const t = d(eye(0.4, { capped: true }), eye(0.4, { capped: true }));
    expect(t.status).toBe('inconclusive');
  });

  it('notes when the screen limited a good result', () => {
    expect(d(eye(0.1, { capped: true }), eye(0.1)).advice).toContain('advice.capped');
    expect(d(eye(0, { capped: true }), eye(0)).advice).not.toContain('advice.capped');
  });

  it('pinhole improvement ≥ 2 lines → glasses likely help', () => {
    expect(pinholeImproves(eye(0.6), eye(0.4))).toBe(true);
    expect(pinholeImproves(eye(0.6), eye(0.5))).toBe(false);
    expect(pinholeImproves(cantSee, eye(0.9))).toBe(true);
    const t = triageDistance({
      right: eye(0.6),
      left: eye(0.7),
      calibrated: true,
      pinhole: { right: eye(0.2), left: eye(0.7) },
    });
    expect(t.status).toBe('refer');
    expect(t.advice).toContain('advice.pinholeHelps');
    expect(t.advice).toContain('advice.pinholeNo');
  });

  it('advice has no duplicates', () => {
    const t = d(cantSee, cantSee, { calibrated: false, age: 3 });
    expect(new Set(t.advice).size).toBe(t.advice.length);
  });
});

describe('near triage', () => {
  const n = (nv: EyeAcuity, age: number, more: Partial<{ glasses: boolean; readers: EyeAcuity; calibrated: boolean }> = {}) =>
    triageNear({ nv, age, calibrated: more.calibrated ?? true, glasses: more.glasses ?? false, readers: more.readers });

  it('good near vision passes with no readers', () => {
    const t = n(eye(0.2), 50);
    expect(t.status).toBe('pass');
    expect(t.add).toBe(0);
  });

  it('presbyopia: worse than N6 at 38+ → monitor with readers power', () => {
    const t = n(eye(0.5), 52);
    expect(t.status).toBe('monitor');
    expect(t.summary).toBe('result.presbyopia');
    expect(t.add).toBe(2);
    expect(t.advice).toContain('advice.readers');
  });

  it('poor near vision under 38 → refer', () => {
    const t = n(eye(0.5), 30);
    expect(t.status).toBe('refer');
    expect(t.summary).toBe('result.young');
    expect(t.add).toBe(0);
  });

  it('cannot read the largest print → refer', () => {
    const t = n(cantSee, 65);
    expect(t.status).toBe('refer');
    expect(t.summary).toBe('result.cantRead');
  });

  it('readers that bring vision to N6 confirm presbyopia', () => {
    const t = n(eye(0.6), 55, { readers: eye(0.2) });
    expect(t.status).toBe('monitor');
    expect(t.summary).toBe('result.readersOk');
    expect(t.advice).toContain('advice.readersWork');
  });

  it('readers that do not help → refer', () => {
    const t = n(eye(0.6), 55, { readers: eye(0.6) });
    expect(t.status).toBe('refer');
    expect(t.summary).toBe('result.readersNo');
    expect(t.advice).not.toContain('advice.readers');
    expect(t.advice).toContain('advice.eyeCheck');
  });

  it('promises readers only as far as the check goes', () => {
    const outlook = (nv: EyeAcuity, age: number, readers?: EyeAcuity) => {
      const r = buildNearResult(nv, age, false, { pxPerMm: 6, method: 'card', at: 1 }, readers);
      return readersOutlook(r.status, r.metrics);
    };
    expect(outlook(eye(0.6), 70)).toEqual({ add: 2.5, outlook: 'likely' });
    expect(outlook(eye(0.6), 70, eye(0.2))?.outlook).toBe('likely');
    expect(outlook(eye(0.6), 70, eye(0.6))).toBeNull(); // tried, did not help enough
    expect(outlook(eye(0.6), 70, eye(0.4))).toBeNull();
    expect(outlook(eye(0.3), 52)).toEqual({ add: 1.5, outlook: 'maybe' }); // reads N6 already
    expect(outlook(eye(0.1), 52)).toBeNull();
    expect(outlook(cantSee, 65)).toBeNull(); // eye check first…
    expect(outlook(cantSee, 65, eye(0.2))?.outlook).toBe('likely'); // …unless the re-test showed they help
  });

  it('borderline N6 at 50+ passes but suggests weak readers', () => {
    const t = n(eye(0.3), 57);
    expect(t.status).toBe('pass');
    expect(t.summary).toBe('result.passAdd');
    expect(t.add).toBe(1.75);
  });

  it('own glasses not enough → advice to update them', () => {
    expect(n(eye(0.5), 60, { glasses: true }).advice).toContain('advice.glassesOld');
  });

  it('uncalibrated → at least monitor', () => {
    expect(n(eye(0.2), 45, { calibrated: false }).status).toBe('monitor');
  });

  it('screen cannot draw N6 → inconclusive', () => {
    expect(n(eye(0.4, { capped: true }), 50).status).toBe('inconclusive');
  });
});

describe('pinhole offer', () => {
  it('offered only for eyes worse than 6/12', async () => {
    const { needsPinhole } = await import('./triage');
    expect(needsPinhole(eye(0.3))).toBe(false);
    expect(needsPinhole(eye(0.4))).toBe(true);
    expect(needsPinhole(cantSee)).toBe(true);
  });
});

describe('move closer to 1 m when the screen cannot draw a 6/60 letter', () => {
  const tri = (r: EyeAcuity, l: EyeAcuity) => triageDistance({ right: r, left: l, calibrated: true, age: 40 });

  it('the bug: failing a largest line smaller than 6/60 can never be urgent on its own', () => {
    const small = eye(0.8, { worse: true }); // largest letter this phone draws at 3 m
    expect(tri(small, small).status).toBe('refer');
  });

  it('offers the re-test only when the failed largest line is below 6/60 and we are further than 1 m', () => {
    expect(needsCloserRetest(eye(0.8, { worse: true }), 3)).toBe(true);
    expect(needsCloserRetest(eye(0.9, { worse: true }), 2)).toBe(true);
    expect(needsCloserRetest(eye(1.0, { worse: true }), 3)).toBe(false); // 6/60 was shown: urgent reachable
    expect(needsCloserRetest(eye(0.8), 3)).toBe(false); // passed something
    expect(needsCloserRetest(eye(0.8, { worse: true }), 1)).toBe(false); // already at 1 m
  });

  it('scales logMAR with distance (the same letter from 3× closer is ~0.48 log units larger)', () => {
    expect(logMARAtDistance(0.8, 3, 1)).toBeCloseTo(0.8 + Math.log10(3), 6);
    expect(logMARAtDistance(1, 6, 3)).toBeCloseTo(1.3, 1);
  });

  it('starts the 1 m run at the converted failed line, between 6/60 and 3/60', () => {
    expect(closerStart(0.8, 3)).toBe(1.3); // 1.277 → 1.3
    expect(closerStart(0.7, 2)).toBe(1); // 1.0
    expect(closerStart(0.5, 2)).toBe(1); // 0.8 → at least 6/60
    expect(closerStart(0.9, 3)).toBe(1.3); // 1.38 → capped at 3/60
  });

  it('still failing at 1 m in both eyes → worse than 6/60 → urgent', () => {
    const at3 = eye(0.8, { worse: true });
    const at1 = eye(closerStart(0.8, 3), { worse: true });
    const final = combineCloser(at3, at1);
    expect(final).toEqual(at1);
    const t = tri(final, final);
    expect(t.status).toBe('urgent');
    expect(t.summary).toBe('result.urgent');
  });

  it('reading 6/60 or better at 1 m is moderate impairment, not urgent', () => {
    const final = combineCloser(eye(0.8, { worse: true }), eye(1.0));
    expect(final.logMAR).toBe(1);
    expect(tri(final, final).status).toBe('refer');
  });

  it('a 1 m result never makes the eye look better than at full distance (short sight)', () => {
    const at3 = eye(0.8, { worse: true }); // effective 0.9
    const better = eye(0.4);
    expect(combineCloser(at3, better)).toEqual(at3);
  });
});
