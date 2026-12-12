import { describe, expect, it } from 'vitest';
import { evaluateEarCheck, makeEarCheckSequence } from './earcheck';
import { classifyHearing, pta4, whoGrade } from './grading';
import { classifyNoise, dbfsToSpl, energyAverageDb, rmsDbfs } from './noise';
import { detectAsymmetry, detectHighFrequencyPattern } from './patterns';
import type { EarThresholds } from './procedure';
import { scoreQuick } from './quick';
import { assessReliability, classifyPress, trialWindowMs } from './reliability';
import { mulberry32 } from './rng';

/** Build thresholds from [500, 1000, 2000, 4000, 8000?]. */
const th = (v: (number | null)[], nr: number[] = []): EarThresholds => {
  const fs = [500, 1000, 2000, 4000, 8000];
  const out: EarThresholds = {};
  v.forEach((t, i) => {
    if (t !== null) out[fs[i]] = { t, nr: nr.includes(fs[i]), ok: true };
  });
  return out;
};

describe('WHO 2021 grades', () => {
  it.each([
    [-5, 'normal'],
    [19.9, 'normal'],
    [20, 'mild'],
    [34.9, 'mild'],
    [35, 'moderate'],
    [50, 'modsevere'],
    [65, 'severe'],
    [80, 'profound'],
    [94.9, 'profound'],
    [95, 'complete'],
  ])('PTA %s → %s', (pta, grade) => expect(whoGrade(pta)).toBe(grade));

  it('PTA4 averages 0.5/1/2/4 kHz and treats no-response as level + 5', () => {
    expect(pta4(th([10, 20, 30, 40]))).toBe(25);
    expect(pta4(th([70, 80, 75, 70], [1000, 4000]))).toBe((70 + 85 + 75 + 75) / 4);
    expect(pta4(th([10, 20, null, 40]))).toBeNull();
  });

  it('grades the better ear and detects WHO unilateral loss', () => {
    expect(classifyHearing(10, 40)).toMatchObject({ grade: 'normal', betterEar: 'R', unilateral: true });
    expect(classifyHearing(40, 25)).toMatchObject({ grade: 'mild', betterEar: 'L', unilateral: false });
    expect(classifyHearing(15, 30).unilateral).toBe(false);
  });
});

describe('interaural asymmetry', () => {
  it('flags ≥ 15 dB at two adjacent frequencies (same ear worse)', () => {
    const a = detectAsymmetry(th([10, 10, 10, 10]), th([10, 10, 25, 30]));
    expect(a).toMatchObject({ asymmetric: true, worseEar: 'L', freqs: [2000, 4000], withinNormal: false });
  });

  it('flags ≥ 20 dB at a single frequency', () => {
    const a = detectAsymmetry(th([10, 10, 10, 40]), th([10, 15, 10, 15]));
    expect(a).toMatchObject({ asymmetric: true, worseEar: 'R', freqs: [4000], maxDiff: 25 });
  });

  it('does not flag 15 dB at non-adjacent frequencies, or opposite signs', () => {
    expect(detectAsymmetry(th([10, 10, 10, 10]), th([25, 10, 25, 10])).asymmetric).toBe(false);
    expect(detectAsymmetry(th([25, 10, 10, 10]), th([10, 25, 10, 10])).asymmetric).toBe(false);
  });

  it('marks asymmetries that stay inside the normal band', () => {
    const a = detectAsymmetry(th([-10, -10, 10, 10]), th([10, 10, 10, 10]));
    expect(a).toMatchObject({ asymmetric: true, worseEar: 'L', withinNormal: true });
  });

  it('uses adjacency among frequencies tested in both ears (8 kHz optional)', () => {
    const a = detectAsymmetry(th([10, 10, 10, 10, 10]), th([10, 10, 10, 25, 30]));
    expect(a.freqs).toEqual([4000, 8000]);
  });
});

describe('high-frequency patterns', () => {
  it('detects a noise notch at 4 kHz with recovery at 8 kHz', () => {
    expect(detectHighFrequencyPattern(th([10, 10, 15, 40, 20])).pattern).toBe('notch');
  });
  it('detects a sloping loss when 8 kHz does not recover', () => {
    expect(detectHighFrequencyPattern(th([10, 10, 20, 40, 50])).pattern).toBe('slope');
  });
  it('reports a high-frequency drop when 8 kHz was not tested', () => {
    expect(detectHighFrequencyPattern(th([10, 10, 20, 35])).pattern).toBe('hf-drop');
  });
  it('ignores shapes that stay inside the normal band, and flat losses', () => {
    expect(detectHighFrequencyPattern(th([0, 0, 5, 20, 0])).pattern).toBe('none');
    expect(detectHighFrequencyPattern(th([40, 40, 40, 45, 45])).pattern).toBe('none');
  });
});

describe('quick-screen scoring', () => {
  const all = { 1000: true, 2000: true, 4000: true };
  it('pass / one ear / both / high-only', () => {
    expect(scoreQuick({ R: all, L: all }).pattern).toBe('pass');
    expect(scoreQuick({ R: all, L: { ...all, 2000: false } }).pattern).toBe('left');
    expect(scoreQuick({ R: { ...all, 1000: false }, L: all }).pattern).toBe('right');
    expect(scoreQuick({ R: { ...all, 4000: false }, L: { ...all, 4000: false } }).pattern).toBe('both-hf');
    expect(scoreQuick({ R: { ...all, 2000: false }, L: { ...all, 4000: false } }).pattern).toBe('both');
  });
  it('counts passes and never treats missing data as a pass', () => {
    const s = scoreQuick({ R: all, L: { 1000: true } });
    expect(s.passCount).toEqual({ R: 3, L: 1 });
    expect(s.failed.L).toEqual([2000, 4000]);
    expect(s.pattern).toBe('left');
  });
});

describe('responses & reliability', () => {
  it('classifies presses relative to tone onset and output latency', () => {
    expect(classifyPress('tone', 500, 600)).toBe('early');
    expect(classifyPress('tone', 500, 700)).toBe('hit');
    expect(classifyPress('tone', 500, 500 + 1020 + 900)).toBe('hit');
    expect(classifyPress('tone', 500, 500 + 1020 + 901)).toBe('late');
    // With 200 ms Bluetooth latency the sound reaches the ear later; a press at +300 ms is still too early.
    expect(classifyPress('tone', 500, 800, 200)).toBe('early');
    expect(classifyPress('catch', 500, 1000)).toBe('false-alarm');
  });

  it('window length is identical for tone and catch trials with the same onset', () => {
    expect(trialWindowMs(300)).toBe(300 + 1020 + 900);
    expect(trialWindowMs(300, 100)).toBe(trialWindowMs(300) + 100);
  });

  it('grades reliability from catch-trial false alarms, anticipations and re-test', () => {
    const base = { toneTrials: 60, catchTrials: 10, catchFalseAlarms: 0, earlyPresses: 0 };
    expect(assessReliability(base)).toMatchObject({ level: 'good', fpRate: 0, index: 1 });
    expect(assessReliability({ ...base, catchFalseAlarms: 2 }).level).toBe('fair');
    expect(assessReliability({ ...base, catchFalseAlarms: 4 })).toMatchObject({ level: 'poor', fpRate: 0.4, index: 0.6 });
    expect(assessReliability({ ...base, earlyPresses: 20 }).level).toBe('poor');
    expect(assessReliability(base, 15).level).toBe('fair');
    expect(assessReliability(base, 20).level).toBe('poor');
    // Small samples: 2 false alarms out of 2 catch trials is already poor; 1 of 3 is only fair.
    expect(assessReliability({ ...base, catchTrials: 2, catchFalseAlarms: 2 }).level).toBe('poor');
    expect(assessReliability({ ...base, catchTrials: 3, catchFalseAlarms: 1 }).level).toBe('fair');
  });
});

describe('left/right check', () => {
  it('sequences always include both ears', () => {
    for (let s = 0; s < 50; s++) {
      const seq = makeEarCheckSequence(mulberry32(s));
      expect(seq).toHaveLength(3);
      expect(seq).toContain('L');
      expect(seq).toContain('R');
    }
  });

  it('detects correct, reversed, mono, one silent side, nothing, unclear', () => {
    expect(evaluateEarCheck(['L', 'R', 'R'], ['L', 'R', 'R'])).toBe('ok');
    expect(evaluateEarCheck(['L', 'R', 'R'], ['R', 'L', 'L'])).toBe('reversed');
    expect(evaluateEarCheck(['L', 'R', 'R'], ['both', 'both', 'R'])).toBe('mono');
    expect(evaluateEarCheck(['L', 'R', 'L'], ['none', 'R', 'none'])).toBe('silent-L');
    expect(evaluateEarCheck(['L', 'R', 'R'], ['L', 'none', 'none'])).toBe('silent-R');
    expect(evaluateEarCheck(['L', 'R', 'R'], ['none', 'none', 'none'])).toBe('none');
    expect(evaluateEarCheck(['L', 'R', 'R'], ['L', 'L', 'R'])).toBe('unclear');
    expect(evaluateEarCheck([], [])).toBe('unclear');
  });
});

describe('ambient noise', () => {
  it('computes RMS in dBFS', () => {
    const sine = Array.from({ length: 4800 }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / 48000));
    expect(rmsDbfs(sine)).toBeCloseTo(-3.01, 1);
    expect(rmsDbfs(new Array(100).fill(0))).toBe(-120);
    expect(rmsDbfs([])).toBe(-120);
  });

  it('energy-averages levels (a loud burst dominates)', () => {
    expect(energyAverageDb([-60, -60])).toBeCloseTo(-60, 6);
    expect(energyAverageDb([-80, -40])).toBeCloseTo(-43.0, 1);
  });

  it('maps to estimated SPL and classifies the room', () => {
    expect(dbfsToSpl(-26)).toBe(94);
    expect(classifyNoise(dbfsToSpl(-85))).toBe('quiet');
    expect(classifyNoise(50)).toBe('ok');
    expect(classifyNoise(60)).toBe('loud');
  });
});
