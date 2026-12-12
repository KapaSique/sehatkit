import { describe, expect, it } from 'vitest';
import {
  autocorrPeriod,
  bandpass,
  butterworth,
  detrend,
  dominantFrequency,
  filter,
  filtfilt,
  goertzelPower,
  magnitudeResponse,
  median,
  resampleUniform,
  std,
} from './dsp';
import { analysePpg, bpmFromPeaks, detectPeaks, methodsAgree, rhythmIrregularity, PPG_FS } from './ppg';
import { fingerCheck, frameStats } from './finger';
import { heartRateRange, triagePulse } from './triage';
import { beatTimes, gaussian, synthNoise, synthPpg } from './testSignals';
import { mulberry32 } from '../../color/logic/prng';

describe('filters', () => {
  const fs = 30;
  const bp = bandpass(0.7, 3.5, fs, 4);

  it('Butterworth is −3 dB at the cut-off', () => {
    expect(magnitudeResponse(butterworth('lowpass', 4, 3.5, fs), 3.5, fs)).toBeCloseTo(Math.SQRT1_2, 3);
    expect(magnitudeResponse(butterworth('highpass', 2, 0.7, fs), 0.7, fs)).toBeCloseTo(Math.SQRT1_2, 3);
  });

  it('band-pass: passband ≈ 1, stopbands attenuated', () => {
    for (const f of [1.2, 1.5, 2]) expect(magnitudeResponse(bp, f, fs)).toBeGreaterThan(0.9);
    expect(magnitudeResponse(bp, 0.1, fs)).toBeLessThan(0.01);
    expect(magnitudeResponse(bp, 0.3, fs)).toBeLessThan(0.1);
    expect(magnitudeResponse(bp, 8, fs)).toBeLessThan(0.02);
    expect(magnitudeResponse(bp, 0, fs)).toBeLessThan(1e-6);
  });

  it('filtered sinusoids follow the designed response', () => {
    const n = fs * 40;
    const sine = (f: number) => Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * f * i) / fs));
    const settle = (y: Float64Array) => std(y.subarray(fs * 10));
    expect(settle(filter(bp, sine(1.5)))).toBeCloseTo(Math.SQRT1_2, 1);
    expect(settle(filter(bp, sine(9)))).toBeLessThan(0.01);
    // zero-phase forward-backward: squared magnitude, no lag
    const x = sine(1.5);
    const y = filtfilt(bp, x);
    let lagCorr = 0;
    for (let i = fs * 5; i < n - fs * 5; i++) lagCorr += x[i] * y[i];
    expect(lagCorr / (n - fs * 10)).toBeGreaterThan(0.45);
  });

  it('detrend removes a ramp but keeps a fast oscillation', () => {
    const x = Float64Array.from({ length: 600 }, (_, i) => 0.5 * i + Math.sin((2 * Math.PI * 1.2 * i) / fs));
    const d = detrend(x, 60);
    expect(Math.abs(median(d.subarray(100, 500)))).toBeLessThan(0.1);
    expect(std(d.subarray(100, 500))).toBeGreaterThan(0.6);
  });

  it('resampling onto a uniform grid interpolates linearly', () => {
    const t = [0, 0.1, 0.25, 0.3, 0.5];
    const v = t.map((x) => 2 * x + 1);
    const out = resampleUniform(t, v, 20);
    expect(out.length).toBe(11);
    out.forEach((y, i) => expect(y).toBeCloseTo(2 * (i / 20) + 1, 9));
  });

  it('Goertzel / spectral scan / autocorrelation find a known frequency', () => {
    const x = Float64Array.from({ length: 900 }, (_, i) => Math.sin((2 * Math.PI * 1.3 * i) / fs));
    expect(goertzelPower(x, 1.3, fs)).toBeGreaterThan(100 * goertzelPower(x, 2.1, fs));
    expect(dominantFrequency(x, fs, 0.7, 3.3).freq).toBeCloseTo(1.3, 2);
    expect(autocorrPeriod(x, fs, 0.3, 1.5)!.period).toBeCloseTo(1 / 1.3, 2);
  });
});

describe('heart rate from synthetic PPG', () => {
  for (const bpm of [60, 90, 150]) {
    it(`${bpm} bpm with noise and fps jitter / dropped frames`, () => {
      const beats = beatTimes(30, () => 60 / bpm);
      const samples = synthPpg({ beats, duration: 30, jitterMs: 8, dropProb: 0.12, noise: 0.3, seed: bpm });
      const est = analysePpg(samples);
      expect(est.bpm).not.toBeNull();
      expect(Math.abs(est.bpm! - bpm)).toBeLessThanOrEqual(2);
      expect(est.agree).toBe(true);
      expect(est.quality).toBeGreaterThanOrEqual(60);
      expect(est.irregular).toBe(false);
    });
  }

  it('works at a low, variable frame rate (≈15–20 fps)', () => {
    const beats = beatTimes(30, () => 60 / 75);
    const est = analysePpg(synthPpg({ beats, duration: 30, fps: 20, dropProb: 0.25, jitterMs: 15, seed: 9 }));
    expect(Math.abs(est.bpm! - 75)).toBeLessThanOrEqual(3);
  });

  it('pure noise is rejected (no bpm, low quality)', () => {
    const est = analysePpg(synthNoise(30));
    expect(est.bpm).toBeNull();
    expect(est.quality).toBeLessThan(50);
  });

  it('finger-loss events reduce quality', () => {
    const beats = beatTimes(30, () => 0.8);
    const s = synthPpg({ beats, duration: 30, seed: 4 });
    expect(analysePpg(s, { fingerLossEvents: 4 }).quality).toBeLessThan(analysePpg(s).quality);
  });

  it('peak detector honours the refractory period and counts beats', () => {
    const fs = PPG_FS;
    const x = Float64Array.from({ length: fs * 10 }, (_, i) => Math.sin((2 * Math.PI * 1.25 * i) / fs));
    const peaks = detectPeaks(x, fs);
    expect(peaks.length).toBeGreaterThanOrEqual(12);
    expect(peaks.length).toBeLessThanOrEqual(13);
    for (let i = 1; i < peaks.length; i++) expect((peaks[i] - peaks[i - 1]) / fs).toBeGreaterThanOrEqual(0.3);
    expect(bpmFromPeaks(peaks, fs).bpm).toBeCloseTo(75, 0);
  });
});

describe('method agreement', () => {
  it('accepts estimates within ±8 bpm only', () => {
    expect(methodsAgree(72, 79)).toBe(true);
    expect(methodsAgree(72, 80)).toBe(true);
    expect(methodsAgree(72, 81)).toBe(false);
    expect(methodsAgree(null, 70)).toBe(false);
  });
});

describe('irregular rhythm screen', () => {
  const rnd = mulberry32(11);

  it('regular rhythm with normal breathing-related variation is not flagged', () => {
    const ibis = Array.from({ length: 35 }, (_, k) => 0.85 + 0.04 * Math.sin(k / 2) + 0.01 * gaussian(rnd));
    const r = rhythmIrregularity(ibis);
    expect(r.valid).toBe(true);
    expect(r.irregular).toBe(false);
    expect(r.nRmssd).toBeLessThan(0.1);
  });

  it('AF-like irregularly irregular intervals are flagged', () => {
    const ibis = Array.from({ length: 35 }, () => 0.75 * (0.65 + 0.7 * rnd()));
    const r = rhythmIrregularity(ibis);
    expect(r.valid).toBe(true);
    expect(r.irregular).toBe(true);
    expect(r.pSd20).toBeGreaterThan(0.3);
  });

  it('a single missed beat (double interval) does not fake irregularity', () => {
    const ibis = Array.from({ length: 30 }, () => 0.8);
    ibis[12] = 1.6;
    expect(rhythmIrregularity(ibis).irregular).toBe(false);
  });

  it('too few beats → not valid', () => {
    expect(rhythmIrregularity([0.8, 0.8, 0.8]).valid).toBe(false);
  });

  it('end to end: irregular beat train through the camera pipeline is detected', () => {
    const r2 = mulberry32(5);
    const beats = beatTimes(30, () => 0.7 * (0.7 + 0.6 * r2()));
    const est = analysePpg(synthPpg({ beats, duration: 30, jitterMs: 5, noise: 0.2, seed: 21 }));
    expect(est.quality).toBeGreaterThanOrEqual(50);
    expect(est.irregular).toBe(true);
  });
});

describe('finger detection', () => {
  const frame = (r: number, g: number, b: number, spread = 0) => {
    const data = new Uint8ClampedArray(40 * 30 * 4);
    for (let i = 0; i < data.length; i += 4) {
      const k = (i / 4) % 2 ? spread : -spread;
      data[i] = r + k;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
    return frameStats(data);
  };

  it('computes channel means and red spread', () => {
    const s = frameStats(new Uint8ClampedArray([10, 20, 30, 255, 30, 20, 10, 255]));
    expect(s).toEqual({ r: 20, g: 20, b: 20, rStd: 10 });
  });

  it('fingertip over lens with flash → ok', () => expect(fingerCheck(frame(210, 60, 40, 3))).toBe('ok'));
  it('dark room without flash → dark', () => expect(fingerCheck(frame(20, 5, 5))).toBe('dark'));
  it('ordinary scene → notRed', () => expect(fingerCheck(frame(170, 160, 150, 5))).toBe('notRed'));
  it('partly covered lens → uneven', () => expect(fingerCheck(frame(150, 50, 40, 40))).toBe('uneven'));
  it('pointing at a lamp → glare', () => expect(fingerCheck(frame(255, 255, 255))).toBe('glare'));
});

describe('heart rate triage', () => {
  const base = { quality: 80, irregular: false, resting: true, symptoms: false };

  it('adult ranges (AHA-based)', () => {
    expect(triagePulse({ ...base, bpm: 72 }).status).toBe('pass');
    expect(triagePulse({ ...base, bpm: 50 }).status).toBe('pass');
    expect(triagePulse({ ...base, bpm: 100 }).status).toBe('pass');
    expect(triagePulse({ ...base, bpm: 45 }).status).toBe('monitor');
    expect(triagePulse({ ...base, bpm: 115 }).status).toBe('monitor');
    expect(triagePulse({ ...base, bpm: 38 }).status).toBe('refer');
    expect(triagePulse({ ...base, bpm: 130 }).status).toBe('refer');
  });

  it('> 150 at rest with symptoms → urgent', () => {
    expect(triagePulse({ ...base, bpm: 160, symptoms: true }).status).toBe('urgent');
    expect(triagePulse({ ...base, bpm: 35, symptoms: true }).status).toBe('urgent');
  });

  it('warning symptoms are urgent at ANY rate, with their own summary (never "normal at rest")', () => {
    const normal = triagePulse({ ...base, bpm: 75, symptoms: true });
    expect(normal.status).toBe('urgent');
    expect(normal.summary).toBe('result.symptoms');
    expect(normal.advice[0]).toBe('advice.urgentNow');
    expect(normal.advice).not.toContain('advice.normal');
    // slightly fast / slightly slow / not resting: still urgent, still the symptoms summary
    for (const p of [{ bpm: 110 }, { bpm: 45 }, { bpm: 130, resting: false }]) {
      const r = triagePulse({ ...base, ...p, symptoms: true });
      expect(r.status).toBe('urgent');
      expect(r.summary).toBe('result.symptoms');
      expect(r.advice).not.toContain('advice.restAgain');
    }
    // refer-level rate + symptoms keeps the rate-specific summary
    expect(triagePulse({ ...base, bpm: 160, symptoms: true }).summary).toBe('result.urgent');
    // no usable reading at all: symptoms still urgent
    const none = triagePulse({ ...base, bpm: null, symptoms: true });
    expect(none.status).toBe('urgent');
    expect(none.summary).toBe('result.symptoms');
    expect(triagePulse({ ...base, bpm: 72, quality: 20, symptoms: true }).status).toBe('urgent');
    expect(triagePulse({ ...base, bpm: null, quality: 40, irregular: true, symptoms: true }).summary).toBe('result.symptoms');
  });

  it('not at rest: refer far above the age-specific monitor limit (+30), monitor otherwise', () => {
    // adult: monitor limit 120 → refer above 150
    expect(triagePulse({ ...base, bpm: 150, resting: false }).status).toBe('monitor');
    const r = triagePulse({ ...base, bpm: 151, resting: false });
    expect(r.status).toBe('refer');
    expect(r.summary).toBe('result.highNotResting');
    expect(r.advice).toContain('advice.restAgain');
    // child 1–5 y: monitor limit 150 → refer above 180
    expect(triagePulse({ ...base, bpm: 175, resting: false, ageYears: 3 }).status).toBe('monitor');
    expect(triagePulse({ ...base, bpm: 185, resting: false, ageYears: 3 }).status).toBe('refer');
    // infant: monitor limit 170 → refer above 200
    expect(triagePulse({ ...base, bpm: 195, resting: false, ageYears: 0.5 }).status).toBe('monitor');
    expect(triagePulse({ ...base, bpm: 205, resting: false, ageYears: 0.5 }).status).toBe('refer');
    // below the lower limit: refer with or without rest
    expect(triagePulse({ ...base, bpm: 38, resting: false }).status).toBe('refer');
    expect(triagePulse({ ...base, bpm: 75, resting: false }).status).toBe('pass');
  });

  it('fast rate without rest → monitor and re-measure', () => {
    const r = triagePulse({ ...base, bpm: 130, resting: false });
    expect(r.status).toBe('monitor');
    expect(r.summary).toBe('result.notResting');
  });

  it('children use age-specific ranges', () => {
    expect(heartRateRange(3).passHi).toBe(140);
    expect(triagePulse({ ...base, bpm: 130, ageYears: 3 }).status).toBe('pass');
    expect(triagePulse({ ...base, bpm: 130, ageYears: 30 }).status).toBe('refer');
    expect(triagePulse({ ...base, bpm: 65, ageYears: 8 }).status).toBe('monitor');
    expect(triagePulse({ ...base, bpm: 150, ageYears: 0 }).status).toBe('pass');
  });

  it('poor quality → inconclusive; irregular with good quality → refer', () => {
    expect(triagePulse({ ...base, bpm: 72, quality: 30 }).status).toBe('inconclusive');
    expect(triagePulse({ ...base, bpm: null }).status).toBe('inconclusive');
    const irr = triagePulse({ ...base, bpm: 80, irregular: true });
    expect(irr.status).toBe('refer');
    expect(irr.summary).toBe('result.irregular');
    expect(triagePulse({ ...base, bpm: null, quality: 40, irregular: true }).status).toBe('refer');
    expect(triagePulse({ ...base, bpm: 160, irregular: true, symptoms: true }).status).toBe('urgent');
  });

  it('noise never produces a rate or an irregular-rhythm flag', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const est = analysePpg(synthNoise(30, seed));
      expect(est.bpm).toBeNull();
      expect(est.irregular).toBe(false);
    }
  });
});
