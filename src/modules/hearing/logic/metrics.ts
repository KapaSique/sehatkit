/**
 * Compact, QR-friendly metrics and the final TestResult.
 *
 * Keys (all values rounded):
 *   m    mode: 'q' quick screen · 'f' full check · 'n' no sound heard at all
 *   r,l  full: PTA4 per ear (dB HL est.) · quick: number of frequencies heard (0–3)
 *   rt,lt per-frequency results per ear
 *        full: thresholds at 500/1000/2000/4000/8000 Hz joined by '/'; 'n' suffix = no response at that level,
 *              '-' = not tested.  e.g. "15/20/20/45/-"
 *        quick: 1000/2000/4000 Hz as '1' heard / '0' missed / '-' not tested.  e.g. "110"
 *   asym largest interaural difference, dB (full only)
 *   g    WHO grade index of the better ear: 0 normal … 6 complete (full only)
 *   fp   false-alarm rate on silent catch trials (0–1, 2 decimals)
 *   rel  answer reliability: 'g' good · 'f' fair · 'p' poor
 *   rf   red flags answered yes: s sudden · p pain/discharge/fever · t one-sided ringing · d dizziness · '0' none
 *   nz   estimated room noise, dB SPL (only if measured)
 */
import type { MetricFormatter, TestResult } from '../../../core/types';
import { AUDIOGRAM_FREQS, QUICK_FREQS } from './constants';
import { gradeIndex } from './grading';
import type { EarThresholds } from './procedure';
import { redFlagCode } from './redflags';
import { triageHearing, type HearingOutcome, type HearingTriage } from './triage';

export function encodeThresholds(th: EarThresholds): string {
  return AUDIOGRAM_FREQS.map((f) => {
    const p = th[f];
    if (!p) return '-';
    return `${Math.round(p.t)}${p.nr ? 'n' : ''}`;
  }).join('/');
}

export function decodeThresholds(s: string | number | undefined): EarThresholds {
  const out: EarThresholds = {};
  if (typeof s !== 'string') return out;
  s.split('/').forEach((part, i) => {
    const f = AUDIOGRAM_FREQS[i];
    const m = /^(-?\d+)(n?)$/.exec(part.trim());
    if (f && m) out[f] = { t: Number(m[1]), nr: m[2] === 'n', ok: true };
  });
  return out;
}

export function encodeQuick(r: Record<number, boolean>): string {
  return QUICK_FREQS.map((f) => (r[f] === undefined ? '-' : r[f] ? '1' : '0')).join('');
}

export function decodeQuick(s: string | number | undefined): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  if (s === undefined) return out;
  String(s)
    .split('')
    .forEach((c, i) => {
      const f = QUICK_FREQS[i];
      if (f && (c === '1' || c === '0')) out[f] = c === '1';
    });
  return out;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export function buildMetrics(o: HearingOutcome, tr: HearingTriage): Record<string, number | string> {
  const base: Record<string, number | string> = {};
  if (o.mode === 'nosound') {
    base.m = 'n';
  } else if (o.mode === 'quick' && o.quick && tr.quick) {
    base.m = 'q';
    base.r = tr.quick.passCount.R;
    base.l = tr.quick.passCount.L;
    base.rt = encodeQuick(o.quick.R);
    base.lt = encodeQuick(o.quick.L);
  } else if (o.full) {
    base.m = 'f';
    if (tr.ptaR != null) base.r = Math.round(tr.ptaR);
    if (tr.ptaL != null) base.l = Math.round(tr.ptaL);
    base.rt = encodeThresholds(o.full.R);
    base.lt = encodeThresholds(o.full.L);
    if (tr.asymmetry) base.asym = Math.round(tr.asymmetry.maxDiff);
    if (tr.grade) base.g = gradeIndex(tr.grade.grade);
  }
  if (o.mode !== 'nosound') {
    base.fp = round2(tr.reliability.fpRate);
    base.rel = tr.reliability.level[0];
  }
  base.rf = redFlagCode(o.redFlags);
  if (o.noiseSpl != null && Number.isFinite(o.noiseSpl)) base.nz = Math.round(o.noiseSpl);
  return base;
}

/** Per-ear value in words: quick screen = beeps heard of 3, full check = estimated PTA in dB HL. */
export const formatHearingMetric: MetricFormatter = (key, value, m, t) => {
  if (key !== 'r' && key !== 'l') return undefined;
  if (m.m === 'q') return t('metric.heard', { n: value, total: QUICK_FREQS.length });
  if (m.m === 'f') return t('metric.db', { v: value });
  return undefined;
};

/** Turn a finished test into the shared TestResult (plus the detailed triage for the module's own result screen). */
export function buildHearingResult(o: HearingOutcome, now = Date.now()): { result: TestResult; triage: HearingTriage } {
  const triage = triageHearing(o);
  const result: TestResult = {
    testId: 'hearing',
    status: triage.status,
    completedAt: now,
    summary: triage.summary,
    metrics: buildMetrics(o, triage),
    advice: triage.advice,
  };
  return { result, triage };
}
