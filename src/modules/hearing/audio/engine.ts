/**
 * Web Audio tone engine.
 *
 * Graph per tone:  OscillatorNode (sine) → GainNode (raised-cosine pulse envelope × level) → ChannelMergerNode input
 * 0 (left) or 1 (right) → destination. Routing through a ChannelMerger puts the signal in exactly ONE output
 * channel; a StereoPannerNode would only change the balance and can leak into the other ear.
 * All timing is scheduled on the AudioContext clock (sample-accurate), not with JS timers.
 */
import { dbHLToAmplitude } from '../logic/calibration';
import type { Ear } from '../logic/constants';
import { pulseStarts, raisedCosineRamp, toneDurationMs, TONE } from '../logic/tone';

export type Route = Ear | 'both';

/** Safety ceiling on the digital amplitude (−1 dBFS) regardless of the requested level. */
const MAX_AMPLITUDE = 0.89;
const RAMP_POINTS = 64;

type AudioCtor = typeof AudioContext;

/** AudioContext constructor, including the prefixed one on old iOS Safari. */
export function audioCtor(): AudioCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  if (typeof AudioContext !== 'undefined') return AudioContext;
  return (window as Window & { webkitAudioContext?: AudioCtor }).webkitAudioContext;
}

export class ToneEngine {
  private ctx: AudioContext | null = null;
  private merger: ChannelMergerNode | null = null;
  private active = new Set<OscillatorNode>();
  private stateListeners = new Set<(running: boolean) => void>();
  /** Swap left/right in software when the user's earphones are reversed and they choose "fix it in the app". */
  private swapped = false;

  swapChannels(): void {
    this.swapped = !this.swapped;
  }

  static get supported(): boolean {
    return audioCtor() !== undefined;
  }

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  /**
   * Called whenever audio starts or stops running: phone call, another app taking the audio, iOS "interrupted",
   * the browser suspending the context. Returns the unsubscribe function.
   */
  onStateChange(listener: (running: boolean) => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  /**
   * Create/resume the AudioContext. MUST be called from a user gesture (tap/click handler): iOS Safari and Chrome
   * keep audio muted until then.
   */
  async unlock(): Promise<boolean> {
    const Ctor = audioCtor();
    if (!Ctor) return false;
    try {
      // iOS 17+: "playback" lets Web Audio play even when the ring/silent switch is on.
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = 'playback';
      if (!this.ctx || this.ctx.state === 'closed') {
        const ctx = new Ctor({ latencyHint: 'interactive' });
        const merger = ctx.createChannelMerger(2);
        // Two discrete output channels: no up/down-mixing that could bleed one ear into the other.
        ctx.destination.channelCount = Math.min(2, ctx.destination.maxChannelCount || 2);
        ctx.destination.channelInterpretation = 'discrete';
        merger.connect(ctx.destination);
        // onstatechange (not addEventListener): also supported by older webkitAudioContext
        ctx.onstatechange = () => {
          if (this.ctx !== ctx) return;
          const running = ctx.state === 'running';
          this.stateListeners.forEach((l) => l(running));
        };
        this.ctx = ctx;
        this.merger = merger;
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  /** Estimated time from scheduling to sound at the ear, ms (Bluetooth adds 150–300 ms; not all browsers report it). */
  latencyMs(): number {
    const c = this.ctx;
    if (!c) return 0;
    const ms = ((c.outputLatency || 0) + (c.baseLatency || 0)) * 1000;
    return Math.max(0, Math.min(500, ms));
  }

  private channel(ear: Ear): number {
    const left = this.swapped ? ear === 'R' : ear === 'L';
    return left ? 0 : 1;
  }

  /**
   * Schedule one pulsed tone `delayMs` from now at `dbHL` (estimated). Returns false if audio is not available.
   */
  playTone(opts: { freq: number; dbHL: number; route: Route; delayMs?: number }): boolean {
    const ctx = this.ctx;
    const merger = this.merger;
    if (!ctx || !merger) return false;
    const amp = Math.min(MAX_AMPLITUDE, dbHLToAmplitude(opts.dbHL, opts.freq));
    const t0 = ctx.currentTime + Math.max(0, opts.delayMs ?? 0) / 1000;
    const pulse = TONE.pulseMs / 1000;
    const ramp = TONE.rampMs / 1000;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = opts.freq;
    const env = ctx.createGain();
    env.gain.value = 0;
    osc.connect(env);
    const channels = opts.route === 'both' ? [0, 1] : [this.channel(opts.route)];
    for (const ch of channels) env.connect(merger, 0, ch);

    // Float32Array (not a plain array): older WebKit only accepts typed arrays for value curves.
    const rampUp = raisedCosineRamp(RAMP_POINTS).map((v) => v * amp);
    const up = new Float32Array(rampUp);
    const down = new Float32Array([...rampUp].reverse());
    for (const startMs of pulseStarts()) {
      const s = t0 + startMs / 1000;
      // Non-overlapping automation: on-ramp [s, s+ramp], hold, off-ramp [s+pulse−ramp, s+pulse].
      env.gain.setValueCurveAtTime(up, s, ramp);
      env.gain.setValueCurveAtTime(down, s + pulse - ramp, ramp);
    }
    osc.start(t0);
    osc.stop(t0 + toneDurationMs() / 1000 + 0.05);
    this.active.add(osc);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
      this.active.delete(osc);
    };
    return true;
  }

  /** Stop every scheduled/playing tone (pause, cancel, leaving the screen). */
  stopAll(): void {
    for (const osc of this.active) {
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
    }
    this.active.clear();
  }

  close(): void {
    this.stopAll();
    const c = this.ctx;
    this.ctx = null;
    this.merger = null;
    if (c && c.state !== 'closed') void c.close().catch(() => undefined);
  }
}
