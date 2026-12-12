import { describe, expect, it } from 'vitest';
import { buildHearingResult, decodeQuick, decodeThresholds, encodeQuick, encodeThresholds } from './metrics';
import type { EarThresholds, FullResults } from './procedure';
import { parseRedFlagCode, redFlagCode, redFlagTriage } from './redflags';
import { triageHearing, worstStatus, type HearingOutcome } from './triage';

const fs = [500, 1000, 2000, 4000, 8000];
const th = (v: (number | null)[], nr: number[] = []): EarThresholds => {
  const out: EarThresholds = {};
  v.forEach((t, i) => {
    if (t !== null) out[fs[i]] = { t, nr: nr.includes(fs[i]), ok: true };
  });
  return out;
};
const goodStats = { toneTrials: 60, catchTrials: 10, catchFalseAlarms: 0, earlyPresses: 0 };
const full = (R: EarThresholds, L: EarThresholds, retestDiff: number | null = 0): FullResults => ({ R, L, retestDiff });
const outcomeFull = (f: FullResults, extra: Partial<HearingOutcome> = {}): HearingOutcome => ({
  mode: 'full',
  redFlags: {},
  stats: goodStats,
  full: f,
  ...extra,
});
const allHeard = { 1000: true, 2000: true, 4000: true };

describe('red flags', () => {
  it('sudden hearing loss is urgent', () => {
    expect(redFlagTriage({ sudden: true })).toMatchObject({ status: 'urgent', summary: 'sum.sudden' });
  });
  it('ear pain / discharge / fever: refer for adults, urgent for children', () => {
    expect(redFlagTriage({ pain: true }, 40).status).toBe('refer');
    expect(redFlagTriage({ pain: true }).status).toBe('refer');
    expect(redFlagTriage({ pain: true }, 6)).toMatchObject({ status: 'urgent', summary: 'sum.earInfectionChild' });
  });
  it('one-sided ringing and dizziness refer', () => {
    expect(redFlagTriage({ tinnitus: true }).status).toBe('refer');
    expect(redFlagTriage({ dizzy: true }).advice).toEqual(['adv.dizzy']);
    expect(redFlagTriage({}).status).toBeNull();
  });
  it('encodes compactly and round-trips', () => {
    expect(redFlagCode({})).toBe('0');
    expect(redFlagCode({ dizzy: true, sudden: true })).toBe('sd');
    expect(parseRedFlagCode('sd')).toEqual({ sudden: true, dizzy: true });
  });
});

describe('status combination', () => {
  it('orders pass < monitor < inconclusive < refer < urgent', () => {
    expect(worstStatus('pass', 'monitor')).toBe('monitor');
    expect(worstStatus('inconclusive', 'monitor')).toBe('inconclusive');
    expect(worstStatus('inconclusive', 'refer')).toBe('refer');
    expect(worstStatus(null, 'urgent', 'refer')).toBe('urgent');
    expect(worstStatus()).toBe('pass');
  });
});

describe('full-check triage', () => {
  it('normal hearing → pass', () => {
    const t = triageHearing(outcomeFull(full(th([10, 5, 10, 15]), th([5, 10, 10, 10]))));
    expect(t).toMatchObject({ status: 'pass', summary: 'sum.normal' });
    expect(t.grade?.grade).toBe('normal');
    expect(t.advice).toContain('adv.safeListening');
    expect(t.advice.at(-1)).toBe('adv.estimate');
  });

  it('red flags override normal tones (sudden → urgent)', () => {
    const t = triageHearing(outcomeFull(full(th([10, 5, 10, 15]), th([5, 10, 10, 10])), { redFlags: { sudden: true } }));
    expect(t).toMatchObject({ status: 'urgent', summary: 'sum.sudden' });
    expect(t.advice[0]).toBe('adv.sudden');
  });

  it('WHO mild → monitor, moderate → refer with hearing-aid advice', () => {
    expect(triageHearing(outcomeFull(full(th([25, 25, 25, 25]), th([25, 25, 30, 25])))).status).toBe('monitor');
    const m = triageHearing(outcomeFull(full(th([40, 40, 45, 45]), th([40, 45, 40, 45]))));
    expect(m).toMatchObject({ status: 'refer', summary: 'sum.grade.moderate' });
    expect(m.advice).toContain('adv.hearingAids');
  });

  it('asymmetry → refer even when the better ear is normal (calibration-robust)', () => {
    const t = triageHearing(outcomeFull(full(th([10, 10, 10, 10]), th([10, 15, 35, 40]))));
    expect(t).toMatchObject({ status: 'refer', summary: 'sum.asymLeft' });
    expect(t.asymmetry?.worseEar).toBe('L');
  });

  it('WHO unilateral loss → refer naming the worse ear', () => {
    const t = triageHearing(outcomeFull(full(th([45, 50, 50, 55]), th([5, 5, 10, 10]))));
    expect(t).toMatchObject({ status: 'refer', summary: 'sum.asymRight' });
    expect(t.grade?.unilateral).toBe(true);
  });

  it('asymmetry inside the normal band → monitor + re-check advice', () => {
    const t = triageHearing(outcomeFull(full(th([-10, -10, 0, 0]), th([10, 10, 5, 0]))));
    expect(t).toMatchObject({ status: 'monitor', summary: 'sum.lessLeft' });
    expect(t.advice).toContain('adv.retest');
  });

  it('noise-notch pattern with otherwise normal average → monitor (high sounds)', () => {
    const t = triageHearing(outcomeFull(full(th([5, 5, 10, 35, 15]), th([5, 5, 10, 35, 15]))));
    expect(t).toMatchObject({ status: 'monitor', summary: 'sum.hf' });
    expect(t.hf?.R.pattern).toBe('notch');
  });

  it('deep high-frequency drop (4 kHz ≥ 40) → refer', () => {
    const t = triageHearing(outcomeFull(full(th([5, 5, 15, 45]), th([5, 5, 15, 45]))));
    expect(t.status).toBe('refer');
    expect(t.advice).toContain('adv.safeListening');
  });

  it('unreliable answers + normal-looking result → inconclusive (no false reassurance)', () => {
    const t = triageHearing(
      outcomeFull(full(th([5, 5, 5, 5]), th([5, 5, 5, 5])), { stats: { ...goodStats, catchFalseAlarms: 5 } }),
    );
    expect(t).toMatchObject({ status: 'inconclusive', summary: 'sum.unreliable' });
    expect(t.reliability.level).toBe('poor');
  });

  it('unreliable answers but a loss is found → still refer', () => {
    const t = triageHearing(
      outcomeFull(full(th([50, 50, 55, 60]), th([50, 55, 55, 60])), { stats: { ...goodStats, catchFalseAlarms: 5 } }),
    );
    expect(t.status).toBe('refer');
    expect(t.advice).toContain('adv.retest');
  });

  it('inconclusive tones + red flag → the red flag decides', () => {
    const t = triageHearing(
      outcomeFull(full(th([5, 5, 5, 5]), th([5, 5, 5, 5])), {
        stats: { ...goodStats, catchFalseAlarms: 5 },
        redFlags: { tinnitus: true },
      }),
    );
    expect(t).toMatchObject({ status: 'refer', summary: 'sum.redflag' });
  });

  it('loud room + abnormal result → advise re-testing somewhere quiet', () => {
    const t = triageHearing(outcomeFull(full(th([25, 25, 25, 25]), th([25, 25, 25, 25])), { noiseSpl: 62 }));
    expect(t.advice).toContain('adv.retest');
  });
});

describe('quick-screen triage', () => {
  const q = (R: Record<number, boolean>, L: Record<number, boolean>, extra: Partial<HearingOutcome> = {}) =>
    triageHearing({ mode: 'quick', redFlags: {}, stats: goodStats, quick: { R, L }, ...extra });

  it('all heard → pass', () => expect(q(allHeard, allHeard)).toMatchObject({ status: 'pass', summary: 'sum.quickPass' }));
  it('one ear missed → refer naming that ear', () =>
    expect(q(allHeard, { ...allHeard, 1000: false })).toMatchObject({ status: 'refer', summary: 'sum.asymLeft' }));
  it('both ears missed only 4 kHz → monitor', () =>
    expect(q({ ...allHeard, 4000: false }, { ...allHeard, 4000: false })).toMatchObject({ status: 'monitor', summary: 'sum.hf' }));
  it('both ears missed → refer', () =>
    expect(q({ ...allHeard, 2000: false }, { ...allHeard, 1000: false }).status).toBe('refer'));
  it('child with ear pain → urgent even if all heard', () =>
    expect(q(allHeard, allHeard, { redFlags: { pain: true }, age: 4 }).status).toBe('urgent'));
});

describe('metrics & TestResult', () => {
  it('encodes thresholds compactly and decodes them back', () => {
    const t = th([15, 20, 25, 70, null], [4000]);
    const s = encodeThresholds(t);
    expect(s).toBe('15/20/25/70n/-');
    const d = decodeThresholds(s);
    expect(d[4000]).toMatchObject({ t: 70, nr: true });
    expect(d[8000]).toBeUndefined();
    expect(decodeThresholds('-5/0/x')).toEqual({ 500: { t: -5, nr: false, ok: true }, 1000: { t: 0, nr: false, ok: true } });
    expect(decodeThresholds(undefined)).toEqual({});
  });

  it('encodes quick results', () => {
    expect(encodeQuick({ 1000: true, 2000: false })).toBe('10-');
    expect(decodeQuick('10-')).toEqual({ 1000: true, 2000: false });
  });

  it('builds a valid, small TestResult for the full check', () => {
    const { result } = buildHearingResult(
      outcomeFull(full(th([10, 15, 35, 40]), th([10, 10, 10, 10])), { redFlags: { dizzy: true }, noiseSpl: 41.4 }),
      123,
    );
    expect(result).toMatchObject({ testId: 'hearing', status: 'refer', completedAt: 123, summary: 'sum.asymRight' });
    expect(result.metrics).toEqual({
      m: 'f',
      r: 25,
      l: 10,
      rt: '10/15/35/40/-',
      lt: '10/10/10/10/-',
      asym: 30,
      g: 0,
      fp: 0,
      rel: 'g',
      rf: 'd',
      nz: 41,
    });
    expect(JSON.stringify(result.metrics).length).toBeLessThan(140);
  });

  it('builds quick and no-sound results', () => {
    const q = buildHearingResult({ mode: 'quick', redFlags: {}, stats: goodStats, quick: { R: allHeard, L: allHeard } });
    expect(q.result.metrics).toMatchObject({ m: 'q', r: 3, l: 3, rt: '111', lt: '111', rf: '0' });
    const n = buildHearingResult({ mode: 'nosound', redFlags: {}, stats: goodStats });
    expect(n.result).toMatchObject({ status: 'refer', summary: 'sum.noSound', metrics: { m: 'n', rf: '0' } });
  });
});
