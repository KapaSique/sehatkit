/**
 * Combines red flags, tone results and reliability into one triage status, a one-line summary and advice.
 *
 * Principles (screening, not diagnosis):
 * - Red flags first: a "yes" to sudden hearing loss is urgent even if every tone was heard.
 * - Calibration-robust findings (asymmetry, high-frequency shape) drive referral as much as absolute levels.
 * - WHO grade of the better ear (estimated): normal → pass, mild → monitor, moderate or worse → refer,
 *   unilateral → refer.
 * - Never falsely reassure: a normal-looking result with many false alarms is "inconclusive"; a loss found despite
 *   false alarms is kept (guessing makes thresholds look better, not worse).
 */
import type { Status } from '../../../core/types';
import { NORMAL_LIMIT_HL, type Ear } from './constants';
import { classifyHearing, pta4, type HearingGrade, type WhoGrade } from './grading';
import { detectAsymmetry, detectHighFrequencyPattern, type AsymmetryFinding, type HfFinding } from './patterns';
import type { FullResults, QuickResults } from './procedure';
import { scoreQuick, type QuickScore } from './quick';
import { redFlagTriage, type RedFlagAnswers } from './redflags';
import { assessReliability, type Reliability, type ResponseStats } from './reliability';
import { classifyNoise } from './noise';

export type HearingMode = 'quick' | 'full';

export interface HearingOutcome {
  /** 'nosound' = the person could not hear the loud reference tone at all, so no test was possible. */
  mode: HearingMode | 'nosound';
  redFlags: RedFlagAnswers;
  age?: number;
  stats: ResponseStats;
  quick?: QuickResults;
  full?: FullResults;
  /** Estimated ambient noise, dB SPL, when the optional microphone check was done. */
  noiseSpl?: number | null;
}

export interface HearingTriage {
  status: Status;
  summary: string;
  advice: string[];
  reliability: Reliability;
  ptaR?: number | null;
  ptaL?: number | null;
  grade?: HearingGrade | null;
  asymmetry?: AsymmetryFinding;
  hf?: Record<Ear, HfFinding>;
  quick?: QuickScore;
}

/** Severity order. "inconclusive" sits between monitor and refer: it must not hide a referral. */
export const STATUS_RANK: Record<Status, number> = { pass: 0, monitor: 1, inconclusive: 1.5, refer: 2, urgent: 3 };

export function worstStatus(...items: (Status | null | undefined)[]): Status {
  let worst: Status = 'pass';
  for (const s of items) if (s && STATUS_RANK[s] > STATUS_RANK[worst]) worst = s;
  return worst;
}

interface Finding {
  status: Status;
  summary: string;
  advice: string[];
  /** Tie-breaker between findings with the same status (higher wins the summary line). */
  prio: number;
}

const side = (e: Ear) => (e === 'L' ? 'Left' : 'Right');

const GRADE_FINDING: Record<WhoGrade, Omit<Finding, 'summary'>> = {
  normal: { status: 'pass', advice: [], prio: 0 },
  mild: { status: 'monitor', advice: ['adv.communication'], prio: 3 },
  moderate: { status: 'refer', advice: ['adv.seeWorker', 'adv.hearingAids', 'adv.communication'], prio: 3 },
  modsevere: { status: 'refer', advice: ['adv.seeWorker', 'adv.hearingAids', 'adv.communication'], prio: 3 },
  severe: { status: 'refer', advice: ['adv.seeWorker', 'adv.hearingAids', 'adv.communication'], prio: 3 },
  profound: { status: 'refer', advice: ['adv.seeWorker', 'adv.hearingAids', 'adv.communication'], prio: 3 },
  complete: { status: 'refer', advice: ['adv.seeWorker', 'adv.hearingAids', 'adv.communication'], prio: 3 },
};

function pickFinding(findings: Finding[]): Finding {
  return findings.reduce((best, f) => {
    const d = STATUS_RANK[f.status] - STATUS_RANK[best.status];
    return d > 0 || (d === 0 && f.prio > best.prio) ? f : best;
  });
}

function fullFindings(full: FullResults, out: HearingTriage): Finding[] {
  const findings: Finding[] = [{ status: 'pass', summary: 'sum.normal', advice: [], prio: 0 }];
  const ptaR = pta4(full.R);
  const ptaL = pta4(full.L);
  out.ptaR = ptaR;
  out.ptaL = ptaL;

  // 1. WHO grade (absolute, estimated).
  if (ptaR !== null && ptaL !== null) {
    const g = classifyHearing(ptaR, ptaL);
    out.grade = g;
    const worse: Ear = g.betterEar === 'R' ? 'L' : 'R';
    if (g.unilateral) {
      findings.push({ status: 'refer', summary: `sum.asym${side(worse)}`, advice: ['adv.seeWorker'], prio: 2 });
    } else {
      findings.push({ ...GRADE_FINDING[g.grade], summary: g.grade === 'normal' ? 'sum.normal' : `sum.grade.${g.grade}` });
      // One ear outside the normal band while the better ear is normal: keep an eye on it.
      if (g.grade === 'normal' && g.worsePta >= NORMAL_LIMIT_HL) {
        findings.push({ status: 'monitor', summary: `sum.less${side(worse)}`, advice: ['adv.retest'], prio: 2 });
      }
    }
  }

  // 2. Interaural asymmetry (calibration-robust).
  const asym = detectAsymmetry(full.R, full.L);
  out.asymmetry = asym;
  if (asym.asymmetric && asym.worseEar) {
    findings.push(
      asym.withinNormal
        ? { status: 'monitor', summary: `sum.less${side(asym.worseEar)}`, advice: ['adv.retest'], prio: 2 }
        : { status: 'refer', summary: `sum.asym${side(asym.worseEar)}`, advice: ['adv.seeWorker'], prio: 2 },
    );
  }

  // 3. High-frequency pattern relative to 1–2 kHz (calibration-robust shape).
  const hf = { R: detectHighFrequencyPattern(full.R), L: detectHighFrequencyPattern(full.L) };
  out.hf = hf;
  for (const e of ['R', 'L'] as Ear[]) {
    if (hf[e].pattern === 'none') continue;
    const refer = hf[e].t4k >= 40;
    findings.push({
      status: refer ? 'refer' : 'monitor',
      summary: 'sum.hf',
      advice: refer ? ['adv.safeListening', 'adv.seeWorker'] : ['adv.safeListening'],
      prio: 1,
    });
  }
  return findings;
}

function quickFinding(q: QuickScore): Finding {
  switch (q.pattern) {
    case 'pass':
      return { status: 'pass', summary: 'sum.quickPass', advice: [], prio: 0 };
    case 'left':
    case 'right':
      return {
        status: 'refer',
        summary: q.pattern === 'left' ? 'sum.asymLeft' : 'sum.asymRight',
        advice: ['adv.seeWorker', 'adv.fullCheck'],
        prio: 2,
      };
    case 'both-hf':
      return { status: 'monitor', summary: 'sum.hf', advice: ['adv.fullCheck', 'adv.safeListening'], prio: 1 };
    case 'both':
      return { status: 'refer', summary: 'sum.quickBoth', advice: ['adv.seeWorker', 'adv.fullCheck'], prio: 2 };
  }
}

export function triageHearing(o: HearingOutcome): HearingTriage {
  const reliability = assessReliability(o.stats, o.full?.retestDiff ?? null);
  const out: HearingTriage = { status: 'pass', summary: 'sum.normal', advice: [], reliability };
  const flags = redFlagTriage(o.redFlags, o.age);

  let tone: Finding;
  let extraAdvice: string[] = [];
  if (o.mode === 'nosound') {
    tone = { status: 'refer', summary: 'sum.noSound', advice: ['adv.seeWorker', 'adv.retest'], prio: 0 };
  } else {
    let findings: Finding[];
    if (o.mode === 'quick' && o.quick) {
      out.quick = scoreQuick(o.quick);
      findings = [quickFinding(out.quick)];
    } else if (o.mode === 'full' && o.full) {
      findings = fullFindings(o.full, out);
    } else {
      findings = [{ status: 'inconclusive', summary: 'sum.unreliable', advice: ['adv.retest'], prio: 0 }];
    }
    tone = pickFinding(findings);
    extraAdvice = findings.flatMap((f) => f.advice);

    if (reliability.level === 'poor') {
      if (STATUS_RANK[tone.status] < STATUS_RANK.refer) {
        tone = { status: 'inconclusive', summary: 'sum.unreliable', advice: ['adv.retest'], prio: 0 };
        extraAdvice = [];
      } else {
        extraAdvice.push('adv.retest');
      }
    } else if (reliability.level === 'fair') {
      extraAdvice.push('adv.retest');
    }
    // A noisy room can mask soft tones: a loss found there should be re-checked somewhere quiet.
    if (o.noiseSpl != null && classifyNoise(o.noiseSpl) === 'loud' && tone.status !== 'pass') {
      extraAdvice.push('adv.retest');
    }
  }

  const status = worstStatus(flags.status, tone.status);
  const flagsLead =
    flags.status !== null && (flags.status === 'urgent' || STATUS_RANK[flags.status] > STATUS_RANK[tone.status]);
  out.status = status;
  out.summary = flagsLead && flags.summary ? flags.summary : tone.summary;

  const advice = [...flags.advice, ...tone.advice, ...extraAdvice];
  if (o.mode !== 'nosound') advice.push('adv.safeListening');
  if (status === 'pass' || status === 'monitor') advice.push('adv.recheck');
  advice.push('adv.estimate');
  out.advice = [...new Set(advice)];
  return out;
}
