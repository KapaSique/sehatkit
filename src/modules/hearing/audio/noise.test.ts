import { afterEach, describe, expect, it, vi } from 'vitest';
import { measureAmbientNoise } from './noise';

/** Minimal fakes for getUserMedia + Web Audio, enough to drive the sampling loop. */
function setup(opts: { failSample?: boolean } = {}) {
  const stop = vi.fn();
  const close = vi.fn(() => Promise.resolve());
  class FakeCtx {
    state = 'running';
    resume = () => Promise.resolve();
    close = close;
    createMediaStreamSource() {
      return { connect: () => undefined };
    }
    createBiquadFilter() {
      return { type: '', frequency: { value: 0 }, connect: () => undefined };
    }
    createAnalyser() {
      return {
        fftSize: 256,
        getFloatTimeDomainData(b: Float32Array) {
          if (opts.failSample) throw new Error('analyser gone');
          b.fill(0.01);
        },
      };
    }
  }
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('AudioContext', FakeCtx);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve({ getTracks: () => [{ stop }] }) } });
  return { stop, close };
}

describe('ambient noise measurement', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('measures a level and releases the microphone', async () => {
    const { stop, close } = setup();
    const r = await measureAmbientNoise(250);
    expect(r.ok).toBe(true);
    expect(stop).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it('an error inside the sampling timer settles the promise and still stops the mic', async () => {
    const { stop, close } = setup({ failSample: true });
    const r = await measureAmbientNoise(250);
    expect(r).toEqual({ ok: false, reason: 'unsupported' });
    expect(stop).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it('a throwing progress callback cannot leave the mic on either', async () => {
    const { stop } = setup();
    const r = await measureAmbientNoise(250, () => {
      throw new Error('setState on a dead screen');
    });
    expect(r.ok).toBe(false);
    expect(stop).toHaveBeenCalled();
  });

  it('can be cancelled (screen left) — resolves at once and releases the mic', async () => {
    const { stop } = setup();
    const ctrl = new AbortController();
    const pending = measureAmbientNoise(60_000, undefined, ctrl.signal);
    setTimeout(() => ctrl.abort(), 150);
    await expect(pending).resolves.toEqual({ ok: false, reason: 'aborted' });
    expect(stop).toHaveBeenCalled();
  });
});
