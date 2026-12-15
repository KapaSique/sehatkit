import type { FingerState, FrameStats } from './finger';
import type { PpgEstimate } from './ppg';

/**
 * What happened during one measurement, for the line shown with `?debug=pulse` in the address: one screenshot from a
 * phone then tells which lens was open and why the reading failed. English only, never shown otherwise.
 */
export interface Probe {
  label: string;
  id: string;
  rear: number;
  chosenBy: string;
  hasTorch: boolean;
  torchOn: boolean;
  width: number;
  height: number;
  fps: number;
  /** Frames per finger state, since this lens was opened. */
  states: Record<FingerState, number>;
  /** Sums of the frame colour, and the time of the first and last frame (ms), for the averages. */
  sum: { r: number; g: number; b: number };
  from: number;
  to: number;
}

export const newProbe = (): Probe => ({
  label: '',
  id: '',
  rear: 0,
  chosenBy: '',
  hasTorch: false,
  torchOn: false,
  width: 0,
  height: 0,
  fps: 0,
  states: { ok: 0, dark: 0, notRed: 0, uneven: 0, glare: 0 },
  sum: { r: 0, g: 0, b: 0 },
  from: 0,
  to: 0,
});

const frames = (p: Probe): number => Object.values(p.states).reduce((a, n) => a + n, 0);

/** Add one frame seen at `t` ms. */
export function probeFrame(p: Probe, t: number, finger: FingerState, s: FrameStats): void {
  if (!frames(p)) p.from = t;
  p.to = t;
  p.states[finger]++;
  p.sum.r += s.r;
  p.sum.g += s.g;
  p.sum.b += s.b;
}

export function describeProbe(p: Probe): string {
  const n = Math.max(1, frames(p));
  const seen = p.to > p.from ? ((frames(p) - 1) * 1000) / (p.to - p.from) : 0;
  const shares = Object.entries(p.states).map(([k, v]) => `${k} ${Math.round((100 * v) / n)}%`);
  return [
    p.label || '(no label)',
    `id …${p.id.slice(-6)}`,
    `rear ${p.rear}, by ${p.chosenBy}`,
    `torch ${p.hasTorch ? 'yes' : 'no'}${p.hasTorch ? (p.torchOn ? '/on' : '/off') : ''}`,
    `${p.width}x${p.height}@${Math.round(p.fps)}, seen ${seen.toFixed(1)} fps`,
    shares.join(' '),
    `rgb ${[p.sum.r, p.sum.g, p.sum.b].map((v) => Math.round(v / n)).join('/')}`,
  ].join(' · ');
}

/** The parts of the signal-quality score, to tell a weak signal from a disturbed one. */
export function describeEstimate(e: PpgEstimate, slips: number): string {
  const bpm = (v: number | null) => (v === null ? '-' : Math.round(v));
  return [
    `q ${e.quality} (${e.channel})`,
    `perfusion ${e.perfusion.toFixed(3)}%`,
    `shape ${e.templateCorr.toFixed(2)}`,
    `prominence ${e.prominence.toFixed(0)}`,
    `bpm ${bpm(e.bpmSpectral)}/${bpm(e.bpmPeaks)}`,
    `slips ${slips}`,
  ].join(' · ');
}
