import type { ReferralData } from './codec';

/**
 * A made-up person with all six checks done and two findings, so anyone can see what SehatKit produces without doing
 * the checks. It never touches the current screening or the register. The values are what the modules store for these
 * measurements (sample.test.ts).
 */
export const SAMPLE: ReferralData = {
  example: true,
  name: 'Amina Bibi',
  age: 52,
  sex: 'f',
  place: 'Thatta',
  date: Date.UTC(2026, 11, 15, 9, 0),
  results: [
    { testId: 'vision', status: 'pass', metrics: { r: 0, l: 0.1, d: 2, cal: 1 }, summary: 'result.pass', summaryParams: { r: '6/6', l: '6/7.5' } },
    { testId: 'near', status: 'monitor', metrics: { nv: 0.5, add: 2, age: 52, gl: 0, cal: 1 }, summary: 'result.presbyopia', summaryParams: { n: 10, p: '+2.00' } },
    {
      testId: 'hearing',
      status: 'refer',
      metrics: { m: 'f', r: 11, l: 29, rt: '10/10/10/15/-', lt: '20/15/30/50/-', asym: 35, g: 0, fp: 0, rel: 'g', rf: '0' },
      summary: 'sum.asymLeft',
    },
    { testId: 'color', status: 'pass', metrics: { e: 0, t: 0, ty: 'n' }, summary: 'result.normal' },
    { testId: 'breath', status: 'pass', metrics: { am: 624, ds: 0, br: 16, mode: 't' }, summary: 'result.normal', summaryParams: { rate: 16, limit: 25 } },
    { testId: 'pulse', status: 'pass', metrics: { q: 100, irr: 0, rest: 1, bpm: 72 }, summary: 'result.normal', summaryParams: { bpm: 72, lo: 50, hi: 100, mlo: 40, mhi: 120 } },
  ],
};
