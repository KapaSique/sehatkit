/**
 * Optional ambient-noise check with the microphone. Nothing is recorded or stored: we only compute a level and
 * release the microphone immediately. Everything degrades gracefully (no mic, permission denied, old browser).
 */
import { dbfsToSpl, energyAverageDb, rmsDbfs } from '../logic/noise';
import { audioCtor } from './engine';

export type NoiseMeasurement = { ok: true; spl: number } | { ok: false; reason: 'denied' | 'unsupported' | 'aborted' };

/**
 * Measure the room level for `durationMs`. Pass an AbortSignal so the caller can stop early (e.g. the screen is
 * left): the microphone is released in every case — success, abort, or any error (also inside the sampling timer).
 */
export async function measureAmbientNoise(
  durationMs = 3000,
  onLevel?: (spl: number, fraction: number) => void,
  signal?: AbortSignal,
): Promise<NoiseMeasurement> {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  const Ctor = audioCtor();
  if (!md?.getUserMedia || !Ctor) return { ok: false, reason: 'unsupported' };
  if (signal?.aborted) return { ok: false, reason: 'aborted' };

  let stream: MediaStream;
  try {
    // Ask the browser not to "clean up" the signal: we want the real room level.
    stream = await md.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch {
    return { ok: false, reason: 'denied' };
  }

  let ctx: AudioContext | null = null;
  try {
    if (signal?.aborted) return { ok: false, reason: 'aborted' };
    ctx = new Ctor();
    if (ctx.state !== 'running') await ctx.resume();
    const src = ctx.createMediaStreamSource(stream);
    // High-pass at 250 Hz: low rumble (fans, traffic) barely masks 1–4 kHz tones; roughly mimics A-weighting.
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 250;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    src.connect(hp);
    hp.connect(analyser);

    const buf = new Float32Array(analyser.fftSize);
    const levels: number[] = [];
    const start = performance.now();
    await new Promise<void>((resolve, reject) => {
      let id: number | undefined;
      const finish = (err?: unknown) => {
        window.clearInterval(id);
        signal?.removeEventListener('abort', onAbort);
        if (err === undefined) resolve();
        else reject(err instanceof Error ? err : new Error(String(err)));
      };
      const onAbort = () => finish();
      signal?.addEventListener('abort', onAbort, { once: true });
      id = window.setInterval(() => {
        // an exception here would otherwise never settle the promise: mic stays on, UI stuck
        try {
          analyser.getFloatTimeDomainData(buf);
          levels.push(rmsDbfs(buf));
          const fraction = Math.min(1, (performance.now() - start) / durationMs);
          onLevel?.(dbfsToSpl(energyAverageDb(levels)), fraction);
          if (fraction >= 1) finish();
        } catch (e) {
          finish(e ?? new Error('noise sampling failed'));
        }
      }, 100);
    });
    if (signal?.aborted) return { ok: false, reason: 'aborted' };
    return { ok: true, spl: dbfsToSpl(energyAverageDb(levels)) };
  } catch {
    return { ok: false, reason: 'unsupported' };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    if (ctx) void ctx.close().catch(() => undefined);
  }
}
