import { describe, expect, it } from 'vitest';
import type { Screening } from '../../core/types';
import {
  clipText,
  decodeReferral,
  encodeReferral,
  fromBase64Url,
  MAX_PAYLOAD,
  referralUrl,
  screeningToReferral,
  toBase64Url,
  type ReferralData,
} from './codec';

const DATE = Date.UTC(2026, 11, 13, 9, 30);

const sample: ReferralData = {
  name: 'Amina',
  age: 34,
  sex: 'f',
  place: 'Camp 4',
  date: DATE,
  results: [
    { testId: 'vision', status: 'refer', metrics: { re: 0.5, le: 0.32 }, summary: 'result.moderate', summaryParams: { eye: 'R' } },
    { testId: 'hearing', status: 'pass', metrics: { pta: 18 } },
    { testId: 'breath', status: 'urgent', metrics: { rr: 62 }, summary: 'result.fast' },
  ],
};

describe('base64url', () => {
  it('round-trips unicode without padding or unsafe characters', () => {
    const text = 'اردو हिन्दी Kiswahili ✓ 👂 "quotes"';
    const enc = toBase64Url(text);
    expect(enc).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(fromBase64Url(enc)).toBe(text);
  });

  it('rejects invalid input', () => {
    expect(fromBase64Url('')).toBeNull();
    expect(fromBase64Url('abc$')).toBeNull();
    expect(fromBase64Url('a')).toBeNull();
    // valid base64 but not valid UTF-8
    expect(fromBase64Url(toBase64Url('x').slice(0, 1) + '_w')).toBeNull();
  });
});

describe('referral codec', () => {
  it('round-trips a full referral', () => {
    const back = decodeReferral(encodeReferral(sample));
    expect(back).toEqual(sample);
  });

  it('keeps unicode names and places intact', () => {
    const d: ReferralData = { ...sample, name: 'محمد علی', place: 'गाँव रामपुर' };
    const back = decodeReferral(encodeReferral(d));
    expect(back?.name).toBe('محمد علی');
    expect(back?.place).toBe('गाँव रामपुर');
  });

  it('keeps babies ages in fractional years', () => {
    const back = decodeReferral(encodeReferral({ ...sample, age: 0.5 }));
    expect(back?.age).toBe(0.5);
  });

  it('builds from a screening in stable test order', () => {
    const s: Screening = {
      id: 'x',
      person: { id: 'p', name: '  Ravi ', age: 7, createdAt: 0 },
      startedAt: 0,
      updatedAt: DATE,
      results: {
        pulse: { testId: 'pulse', status: 'pass', completedAt: 0, summary: 'ok', metrics: { bpm: 88 } },
        vision: { testId: 'vision', status: 'monitor', completedAt: 0, summary: 'mild', metrics: { va: 0.2 } },
      },
    };
    const d = screeningToReferral(s);
    expect(d.name).toBe('Ravi');
    expect(d.results.map((r) => r.testId)).toEqual(['vision', 'pulse']);
  });

  it('stays under the size bound even with huge input, keeping every status', () => {
    const long = 'ب'.repeat(200);
    const big: ReferralData = {
      name: long,
      place: long,
      age: 41,
      sex: 'm',
      date: DATE,
      results: (['vision', 'near', 'hearing', 'color', 'breath', 'pulse'] as const).map((testId) => ({
        testId,
        status: 'refer' as const,
        summary: 'result.some.long.summary.key',
        summaryParams: { a: 'xxxxxxxxxxxxxxxx', b: 123.456789 },
        metrics: { m1: 1.23456, m2: 'some long text value here', m3: 99.999, m4: 12, m5: -3.14159 },
      })),
    };
    const enc = encodeReferral(big);
    expect(enc.length).toBeLessThanOrEqual(MAX_PAYLOAD);
    const back = decodeReferral(enc)!;
    expect(back.results).toHaveLength(6);
    expect(back.results.every((r) => r.status === 'refer')).toBe(true);
    expect(back.age).toBe(41);
  });

  it('a typical full screening fits without losing detail', () => {
    const enc = encodeReferral(sample);
    expect(enc.length).toBeLessThan(300);
    expect(decodeReferral(enc)?.results[0].summary).toBe('result.moderate');
  });

  it('returns null for bad input', () => {
    expect(decodeReferral(undefined)).toBeNull();
    expect(decodeReferral('')).toBeNull();
    expect(decodeReferral('not base64!')).toBeNull();
    expect(decodeReferral(toBase64Url('not json'))).toBeNull();
    expect(decodeReferral(toBase64Url('[]'))).toBeNull();
    expect(decodeReferral(toBase64Url(JSON.stringify({ v: 2, d: 1, r: [] })))).toBeNull();
    expect(decodeReferral(toBase64Url(JSON.stringify({ v: 1, r: [] })))).toBeNull();
    expect(decodeReferral(toBase64Url(JSON.stringify({ v: 1, d: 1, r: [['zz', 0, {}]] })))).toBeNull();
    expect(decodeReferral(toBase64Url(JSON.stringify({ v: 1, d: 1, r: [['v', 9, {}]] })))).toBeNull();
  });

  it('drops invalid optional fields instead of failing', () => {
    const enc = toBase64Url(JSON.stringify({ v: 1, d: 10, a: -4, s: 'q', n: 5, r: [['h', 0, { ok: 1, bad: { x: 1 } }, 'bad key!']] }));
    const back = decodeReferral(enc)!;
    expect(back).toEqual({ date: 600000, results: [{ testId: 'hearing', status: 'pass', metrics: { ok: 1 } }] });
  });

  it('builds a fragment URL so data never reaches a server', () => {
    expect(referralUrl('abc', { origin: 'https://x.org', pathname: '/app/' })).toBe('https://x.org/app/#/r/abc');
  });
});

/** A realistic, fully filled-in screening (all six tests, full hearing audiogram). */
const full = (name?: string, place?: string): ReferralData => ({
  name,
  place,
  age: 52,
  sex: 'm',
  date: DATE,
  results: [
    { testId: 'vision', status: 'refer', metrics: { r: 0.5, l: '>1.0', d: 3, cal: 1 }, summary: 'result.refer', summaryParams: { r: '6/19', l: '<6/60' } },
    { testId: 'near', status: 'monitor', metrics: { nv: 0.6, add: 2.25, age: 52, gl: 0, cal: 1 }, summary: 'result.readers', summaryParams: { n: 13, p: '+2.25' } },
    {
      testId: 'hearing',
      status: 'refer',
      metrics: { m: 'f', r: 49, l: 24, rt: '40/45/50/60n/70n', lt: '15/20/25/30/-', asym: 30, g: 2, fp: 0.08, rel: 'g', rf: '0', nz: 38 },
      summary: 'result.moderate',
    },
    { testId: 'color', status: 'pass', metrics: { e: 0, t: 0, ty: 'n' }, summary: 'result.normal' },
    { testId: 'breath', status: 'pass', metrics: { am: 600, ds: 0, br: 18, mode: 'tap' }, summary: 'result.normal' },
    { testId: 'pulse', status: 'pass', metrics: { q: 82, irr: 0, rest: 1, bpm: 72 }, summary: 'result.normal', summaryParams: { bpm: 72, lo: 60, hi: 100 } },
  ],
});

const metricsOf = (d: ReferralData | null, id: string) => d?.results.find((r) => r.testId === id)?.metrics ?? {};

describe('referral size reduction never corrupts medical values', () => {
  const big = full('ب'.repeat(120), 'گاؤں'.repeat(30));

  it('hearing thresholds survive whole or are dropped whole — never cut mid-number', () => {
    for (let max = 120; max <= 900; max += 8) {
      const back = decodeReferral(encodeReferral(big, max));
      const h = metricsOf(back, 'hearing');
      if (h.rt !== undefined) expect(h.rt).toBe('40/45/50/60n/70n');
      if (h.lt !== undefined) expect(h.lt).toBe('15/20/25/30/-');
      expect(back?.results).toHaveLength(6);
    }
  });

  it('reading-glasses power +2.25 D is never rounded to 2.3', () => {
    let seen = 0;
    for (let max = 120; max <= 900; max += 8) {
      const add = metricsOf(decodeReferral(encodeReferral(big, max)), 'near').add;
      if (add !== undefined) {
        expect(add).toBe(2.25);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('decoder drops (does not cut) an over-long string metric from a foreign payload', () => {
    const enc = toBase64Url(JSON.stringify({ v: 1, d: 1, r: [['h', 2, { rt: '1'.repeat(41), r: 40 }]] }));
    expect(decodeReferral(enc)?.results[0].metrics).toEqual({ r: 40 });
  });

  it('a long unicode name is shortened before any medical metric is dropped', () => {
    const name = `محمد علی 👂 ${'ب'.repeat(150)}`;
    const back = decodeReferral(encodeReferral(full(name, 'गाँव रामपुर'.repeat(10))))!;
    // every metric of every test survives
    for (const r of full().results) expect(metricsOf(back, r.testId)).toEqual(r.metrics);
    expect(back.name!.length).toBeLessThan(name.length);
    expect(back.name!.startsWith('محمد علی')).toBe(true);
    expect(back.name!.endsWith('…')).toBe(true);
    expect(back.name).not.toContain('\uFFFD');
  });

  it('drops metrics of passed tests before those of referred tests', () => {
    // just too small for every metric: the passed tests lose their numbers first
    let back: ReferralData | null = null;
    for (let max = 900; max >= 120; max -= 4) {
      back = decodeReferral(encodeReferral(big, max));
      if (Object.keys(metricsOf(back, 'pulse')).length === 0) break;
    }
    expect(Object.keys(metricsOf(back, 'pulse'))).toHaveLength(0);
    expect(metricsOf(back, 'hearing').r).toBe(49);
    expect(metricsOf(back, 'vision').l).toBe('>1.0');
  });
});

describe('clipText', () => {
  it('cuts by code point and marks the cut', () => {
    expect(clipText('abc', 5)).toBe('abc');
    expect(clipText('abcdef', 4)).toBe('abc…');
    expect(clipText('👂👂👂👂', 3)).toBe('👂👂…');
    expect(clipText('abc', 0)).toBeUndefined();
    expect(clipText(undefined, 4)).toBeUndefined();
  });
});
