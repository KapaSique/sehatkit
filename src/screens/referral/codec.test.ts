import { describe, expect, it } from 'vitest';
import type { Screening } from '../../core/types';
import {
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
