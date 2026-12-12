import { describe, expect, it } from 'vitest';
import type { EyeAcuity } from './staircase';
import { pinholeImproves, triageDistance, triageNear } from './triage';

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
