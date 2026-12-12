import { describe, expect, it } from 'vitest';
import {
  amplitudeToDbHL,
  dbHLToAmplitude,
  DEFAULT_CALIBRATION,
  fullScaleHL,
  maxTestLevel,
  retsplAt,
  SAFETY_MAX_HL,
} from './calibration';
import { pulseStarts, raisedCosineRamp, toneDurationMs, TONE } from './tone';

describe('calibration (estimated dB HL ↔ amplitude)', () => {
  it('uses table RETSPL values and interpolates on a log-frequency axis', () => {
    expect(retsplAt(1000)).toBe(5.5);
    expect(retsplAt(4000)).toBe(15);
    // 1414 Hz is half-way (in octaves) between 1000 and 2000 → but 1500 is in the table; check 750 Hz instead.
    const mid = retsplAt(Math.SQRT2 * 500); // half an octave above 500
    expect(mid).toBeCloseTo((9.5 + 5.5) / 2, 5);
    expect(retsplAt(50)).toBe(28); // clamped below the table
    expect(retsplAt(20000)).toBe(15.5); // clamped above
  });

  it('20 dB step = 10× amplitude, 6 dB ≈ 2×', () => {
    const a = dbHLToAmplitude(20, 1000);
    expect(dbHLToAmplitude(40, 1000) / a).toBeCloseTo(10, 6);
    expect(dbHLToAmplitude(26, 1000) / a).toBeCloseTo(1.995, 2);
  });

  it('round-trips amplitude → dB HL', () => {
    for (const f of [500, 1000, 2000, 4000, 8000]) {
      for (const db of [-10, 0, 25, 60]) {
        expect(amplitudeToDbHL(dbHLToAmplitude(db, f), f)).toBeCloseTo(db, 6);
      }
    }
  });

  it('full scale corresponds to the assumed max SPL minus RETSPL', () => {
    expect(fullScaleHL(1000)).toBeCloseTo(DEFAULT_CALIBRATION.fullScaleSpl - 5.5);
    expect(dbHLToAmplitude(fullScaleHL(1000), 1000)).toBeCloseTo(1, 6);
  });

  it('clamps amplitude to [0, 1]', () => {
    expect(dbHLToAmplitude(200, 1000)).toBe(1);
    expect(dbHLToAmplitude(-300, 1000)).toBeGreaterThanOrEqual(0);
  });

  it('max test level keeps headroom, is a multiple of 5 and never exceeds the safety cap', () => {
    expect(maxTestLevel(1000)).toBe(80);
    expect(maxTestLevel(4000)).toBe(70);
    expect(maxTestLevel(8000)).toBe(70);
    expect(maxTestLevel(500)).toBe(75);
    for (const f of [250, 500, 1000, 2000, 4000, 8000]) {
      const m = maxTestLevel(f);
      expect(m % 5).toBe(0);
      expect(m).toBeLessThanOrEqual(SAFETY_MAX_HL);
      expect(dbHLToAmplitude(m, f)).toBeLessThan(Math.pow(10, -3 / 20) + 1e-9);
    }
    // A very loud device would still be capped at the safety limit.
    expect(maxTestLevel(1000, { ...DEFAULT_CALIBRATION, fullScaleSpl: 120 })).toBe(SAFETY_MAX_HL);
  });
});

describe('pulsed tone', () => {
  it('3 pulses of 220 ms with 180 ms gaps last 1020 ms', () => {
    expect(toneDurationMs()).toBe(1020);
    expect(pulseStarts()).toEqual([0, 400, 800]);
  });

  it('ramps fit inside each pulse (no overlapping automation)', () => {
    expect(TONE.rampMs * 2).toBeLessThan(TONE.pulseMs);
    expect(TONE.rampMs).toBeGreaterThanOrEqual(10);
    expect(TONE.rampMs).toBeLessThanOrEqual(20);
  });

  it('raised-cosine ramp goes smoothly from 0 to 1 and is point-symmetric', () => {
    const r = raisedCosineRamp(64);
    expect(r).toHaveLength(64);
    expect(r[0]).toBeCloseTo(0, 10);
    expect(r[63]).toBeCloseTo(1, 10);
    for (let i = 1; i < r.length; i++) expect(r[i]).toBeGreaterThanOrEqual(r[i - 1]);
    for (let i = 0; i < r.length; i++) expect(r[i] + r[63 - i]).toBeCloseTo(1, 10);
    expect(raisedCosineRamp(1)).toHaveLength(2);
  });
});
