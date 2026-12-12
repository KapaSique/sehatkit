/**
 * Optional ambient-noise check with the microphone. Nothing is recorded or stored: we only compute a level and
 * release the microphone immediately. Everything degrades gracefully (no mic, permission denied, old browser).
 */
import { dbfsToSpl, energyAverageDb, rmsDbfs } from '../logic/noise';
import { audioCtor } from './engine';

export type NoiseMeasurement = { ok: true; spl: number } | { ok: false; reason: 'denied' | 'unsupported' };

export async function measureAmbientNoise(
  durationMs = 3000,
  onLevel?: (spl: number, fraction: number) => void,
): Promise<NoiseMeasurement> {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  const Ctor = audioCtor();
  if (!md?.getUserMedia || !Ctor) return { ok: false, reason: 'unsupported' };

  let stream: MediaStream;
  try {
    // Ask the browser not to "clean up" the signal: we want the real room level.
    stream = await md.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch {
    return { ok: false, reason: 'denied' };
  }

  const ctx = new Ctor();
  try {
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
    await new Promise<void>((resolve) => {
      const id = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        levels.push(rmsDbfs(buf));
        const fraction = Math.min(1, (performance.now() - start) / durationMs);
        onLevel?.(dbfsToSpl(energyAverageDb(levels)), fraction);
        if (fraction >= 1) {
          window.clearInterval(id);
          resolve();
        }
      }, 100);
    });
    return { ok: true, spl: dbfsToSpl(energyAverageDb(levels)) };
  } catch {
    return { ok: false, reason: 'unsupported' };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close().catch(() => undefined);
  }
}
