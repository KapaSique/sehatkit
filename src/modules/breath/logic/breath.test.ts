import { describe, expect, it } from 'vitest';
import { fastThreshold, needsRecount, slowThreshold, triageBreath } from './triage';
import { intervalRate, rateFromTaps, recountRate, tapsLookUneven } from './taps';
import { estimateBreathRate, motionFraction, type MotionSample } from './accel';
import { mulberry32 } from '../../color/logic/prng';
import { gaussian } from '../../pulse/logic/testSignals';

describe('IMCI fast-breathing thresholds', () => {
  it('uses the WHO IMCI cut-offs under 5 and conservative norms above', () => {
    expect(fastThreshold(0)).toBe(60);
    expect(fastThreshold(1)).toBe(60);
    expect(fastThreshold(2)).toBe(50);
    expect(fastThreshold(11)).toBe(50);
    expect(fastThreshold(12)).toBe(40);
    expect(fastThreshold(59)).toBe(40);
    expect(fastThreshold(60)).toBe(31);
    expect(fastThreshold(155)).toBe(31);
    expect(fastThreshold(156)).toBe(25);
    expect(fastThreshold(40 * 12)).toBe(25);
  });

  const s = (rate: number, ageMonths: number, dangerSign = false) => triageBreath({ rate, ageMonths, dangerSign }).status;

  it('young infant < 2 months: 60 is fast (urgent), 59–57 borderline, 56 normal', () => {
    expect(s(60, 1)).toBe('urgent');
    expect(s(59, 1)).toBe('monitor');
    expect(s(57, 1)).toBe('monitor');
    expect(s(56, 1)).toBe('pass');
  });

  it('2–11 months: boundary at 50', () => {
    expect(s(50, 2)).toBe('urgent');
    expect(s(49, 2)).toBe('monitor');
    expect(s(46, 6)).toBe('pass');
    expect(s(50, 11)).toBe('urgent');
  });

  it('12–59 months: boundary at 40', () => {
    expect(s(40, 12)).toBe('urgent');
    expect(s(39, 12)).toBe('monitor');
    expect(s(36, 30)).toBe('pass');
    expect(s(40, 59)).toBe('urgent');
  });

  it('5 years and older: fast → refer (not urgent)', () => {
    expect(s(40, 60)).toBe('refer');
    expect(s(31, 100)).toBe('refer');
    expect(s(30, 100)).toBe('monitor');
    expect(s(25, 156)).toBe('refer');
    expect(s(24, 156)).toBe('monitor');
    expect(s(22, 300)).toBe('monitor');
    expect(s(16, 300)).toBe('pass');
  });

  it('danger sign → urgent whatever the rate, even without counting', () => {
    expect(s(30, 24, true)).toBe('urgent');
    const r = triageBreath({ rate: null, ageMonths: 24, dangerSign: true });
    expect(r.status).toBe('urgent');
    expect(r.summary).toBe('result.dangerNoCount');
  });

  it('very slow breathing → refer', () => {
    expect(slowThreshold(6)).toBe(20);
    expect(s(14, 6)).toBe('refer');
    expect(s(8, 400)).toBe('refer');
  });

  it('suggests a second count near the threshold', () => {
    expect(needsRecount(45, 6)).toBe(true);
    expect(needsRecount(55, 6)).toBe(true);
    expect(needsRecount(44, 6)).toBe(false);
    expect(needsRecount(30, 24)).toBe(false);
  });
});

describe('rate from taps', () => {
  it('counts taps in the minute that starts with the first tap', () => {
    const taps = Array.from({ length: 41 }, (_, i) => 1000 + i * 1500); // 40/min, 41st tap at exactly 60 s
    expect(rateFromTaps(taps)).toBe(40);
    expect(intervalRate(taps)).toBeCloseTo(40, 6);
    expect(tapsLookUneven(taps)).toBe(false);
  });

  it('scales a partial count to per-minute', () => {
    const taps = Array.from({ length: 20 }, (_, i) => i * 1500);
    expect(rateFromTaps(taps, 30_000)).toBe(40);
  });

  it('flags uneven tapping (missed breaths) and handles few taps', () => {
    const taps = [0, 1000, 2000, 3000, 30000, 59000];
    expect(tapsLookUneven(taps)).toBe(true);
    expect(intervalRate([0, 1000])).toBeNull();
    expect(rateFromTaps([])).toBe(0);
  });

  it('uses the repeat count after a recount (IMCI), not the average', () => {
    expect(recountRate([])).toBeUndefined();
    expect(recountRate([48])).toBe(48);
    expect(recountRate([48, 53])).toBe(53);
    // a fast second count must not be averaged back under the 50/min cut-off (2–11 months)
    const rate = recountRate([46, 54])!;
    expect(triageBreath({ rate, ageMonths: 6, dangerSign: false }).status).not.toBe('pass');
    expect(recountRate([54, 46])).toBe(46);
  });
});

/** Phone lying on a breathing belly: tilt oscillation mostly on y, a little on x/z, plus drift and noise. */
function synthBelly(
  ratePerMin: number,
  opts: { seconds?: number; amp?: number; noise?: number; seed?: number; spikes?: number } = {},
): MotionSample[] {
  const rnd = mulberry32(opts.seed ?? 1);
  const amp = opts.amp ?? 0.15;
  const noise = opts.noise ?? 0.02;
  const f = ratePerMin / 60;
  const out: MotionSample[] = [];
  let t = 0;
  while (t < (opts.seconds ?? 60) * 1000) {
    const s = t / 1000;
    const breath = Math.sin(2 * Math.PI * f * s) + 0.25 * Math.sin(4 * Math.PI * f * s + 0.7);
    const drift = 0.004 * s + 0.05 * Math.sin(2 * Math.PI * 0.02 * s);
    out.push({
      t,
      x: 0.3 * amp * breath + drift + noise * gaussian(rnd),
      y: 0.5 + amp * breath + noise * gaussian(rnd),
      z: 9.78 - 0.2 * amp * breath + drift + noise * gaussian(rnd),
    });
    t += 1000 / 60 + 4 * (rnd() - 0.5); // ~60 Hz with jitter
  }
  const spikes = opts.spikes ?? 0;
  for (let k = 0; k < spikes; k++) {
    const i0 = Math.floor(rnd() * (out.length - 60));
    for (let i = i0; i < i0 + 60; i++) {
      out[i].x += 3 * gaussian(rnd);
      out[i].z += 3 * gaussian(rnd);
    }
  }
  return out;
}

describe('accelerometer breathing rate (auto mode)', () => {
  for (const rate of [24, 36, 48, 65]) {
    it(`estimates ${rate}/min from a noisy, drifting signal`, () => {
      const est = estimateBreathRate(synthBelly(rate, { seed: rate }));
      expect(est.quality).toBe('good');
      expect(Math.abs(est.rate! - rate)).toBeLessThanOrEqual(2);
    });
  }

  it('rejects pure sensor noise (no breathing)', () => {
    const est = estimateBreathRate(synthBelly(40, { amp: 0, noise: 0.02, seed: 3 }));
    expect(est.quality).not.toBe('good');
    expect(est.rate).toBeNull();
  });

  it('rejects strong random motion without a rhythm', () => {
    const est = estimateBreathRate(synthBelly(40, { amp: 0, noise: 0.15, seed: 8 }));
    expect(est.rate).toBeNull();
  });

  it('detects motion artefacts (child moved / phone handled)', () => {
    const s = synthBelly(40, { seed: 5, spikes: 8 });
    expect(motionFraction(s)).toBeGreaterThan(0.08);
    expect(estimateBreathRate(s).quality).toBe('motion');
  });

  it('needs at least 20 s of data', () => {
    expect(estimateBreathRate(synthBelly(40, { seconds: 10 })).quality).toBe('short');
  });
});
