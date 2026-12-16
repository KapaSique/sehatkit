/**
 * Triage rules (screening, not diagnosis). Conservative: when unsure, refer.
 *
 * Distance vision — WHO ICD-11 (9D90) categories of presenting distance acuity (WHO World report on vision 2019):
 *   mild impairment      worse than 6/12   (logMAR > 0.30)
 *   moderate impairment  worse than 6/18   (logMAR > 0.48)
 *   severe impairment    worse than 6/60   (logMAR > 1.00)
 *   blindness            worse than 3/60   (logMAR > 1.30)
 * Rules:
 *   better eye worse than 6/60                      → urgent (severe impairment of the person, not just one eye)
 *   either eye worse than 6/12                      → refer
 *   difference between eyes ≥ 0.2 logMAR (2 lines) → refer (amblyopia / unilateral disease risk)
 *   child under 6 with 6/9 or worse in either eye   → refer (stricter paediatric screening cut-off)
 *   worse eye 6/9 … 6/12                            → monitor
 *   otherwise                                       → pass
 *   screen not calibrated with a card               → at least monitor
 *
 * Near vision at 40 cm (both eyes, usual correction): N6 ≈ logMAR 0.3 is the usual "functional near vision"
 * cut-off (WHO near-vision impairment: worse than N6 / M0.8 at 40 cm).
 *   cannot read the largest print                   → refer
 *   worse than N6 and age ≥ 38                      → monitor + ready-made readers advice (typical presbyopia)
 *   worse than N6 and age < 38                      → refer (not typical presbyopia)
 *   still worse than N6 with readers on             → refer
 */
import type { Status } from '../../../core/types';
import { EPS, LOGMAR_3_60, LOGMAR_6_12, LOGMAR_6_60, LOGMAR_6_9, r1 } from './acuity';
import { estimateReadingAdd, PRESBYOPIA_MIN_AGE } from './readingAdd';
import { decodeAcuity, effectiveLogMAR, type EyeAcuity } from './staircase';

export interface Triage {
  status: Status;
  /** i18n key (module namespace). */
  summary: string;
  /** i18n keys (module namespace), most important first, no duplicates. */
  advice: string[];
}

const RANK: Record<Status, number> = { inconclusive: -1, pass: 0, monitor: 1, refer: 2, urgent: 3 };

/** Small accumulator: status only ever goes up; the summary follows the first rule that set the top status. */
function builder(initial: Status, summary: string) {
  const t: Triage = { status: initial, summary, advice: [] };
  return {
    t,
    raise(status: Status, key: string) {
      if (RANK[status] > RANK[t.status]) {
        t.status = status;
        t.summary = key;
      }
    },
    add(key: string) {
      if (!t.advice.includes(key)) t.advice.push(key);
    },
  };
}

/** Screen-limited: the person passed the smallest letter the screen can draw, but that letter is still big. */
function screenLimited(e: EyeAcuity, limit: number): boolean {
  return e.capped && e.logMAR > limit + EPS;
}

export interface DistanceInput {
  right: EyeAcuity;
  left: EyeAcuity;
  age?: number;
  /** Screen measured with a real card (not estimated). */
  calibrated: boolean;
  pinhole?: { right?: EyeAcuity; left?: EyeAcuity };
}

/** Did looking through a pinhole improve the eye by ≥ 0.2 logMAR (2 lines)? → refractive error likely. */
export function pinholeImproves(base: EyeAcuity, pinhole: EyeAcuity): boolean {
  return r1(effectiveLogMAR(base) - effectiveLogMAR(pinhole)) >= 0.2 - EPS;
}

/** An eye the triage below calls "a little below normal": 6/9 or worse. */
export const belowNormal = (logMAR: number): boolean => logMAR >= LOGMAR_6_9 - 0.01;

export function triageDistance(i: DistanceInput): Triage {
  if (screenLimited(i.right, LOGMAR_6_12) || screenLimited(i.left, LOGMAR_6_12)) {
    return { status: 'inconclusive', summary: 'result.screen', advice: ['advice.screen'] };
  }
  const r = effectiveLogMAR(i.right);
  const l = effectiveLogMAR(i.left);
  const better = Math.min(r, l);
  const worse = Math.max(r, l);
  const b = builder('pass', 'result.pass');

  if (better > LOGMAR_6_60 + EPS) {
    b.raise('urgent', 'result.urgent');
    b.add('advice.urgent');
  }
  if (worse > LOGMAR_6_12 + EPS) {
    b.raise('refer', 'result.refer');
    b.add('advice.refer');
  }
  if (r1(Math.abs(r - l)) >= 0.2 - EPS) {
    b.raise('refer', 'result.diff');
    // the lazy-eye advice is about children; an adult needs to know what to do
    b.add(i.age !== undefined && i.age >= 18 ? 'advice.diffAdult' : 'advice.diff');
  }
  if (i.age !== undefined && i.age < 6 && belowNormal(worse)) {
    b.raise('refer', 'result.child');
    b.add('advice.child');
  }
  if (belowNormal(worse)) {
    b.raise('monitor', 'result.monitor');
    if (b.t.status === 'monitor') b.add('advice.monitor');
  }

  for (const eye of ['right', 'left'] as const) {
    const ph = i.pinhole?.[eye];
    if (!ph) continue;
    if (pinholeImproves(i[eye], ph)) b.add('advice.pinholeHelps');
    else if (effectiveLogMAR(i[eye]) > LOGMAR_6_12 + EPS) b.add('advice.pinholeNo');
  }

  if (!i.calibrated) {
    b.raise('monitor', 'result.notCalibrated');
    b.add('advice.notCalibrated');
  }
  if ((i.right.capped && i.right.logMAR > EPS) || (i.left.capped && i.left.logMAR > EPS)) b.add('advice.capped');
  if (b.t.status === 'pass') b.add('advice.pass');
  return b.t;
}

/** Near vision cut-off at 40 cm: N6 ≈ logMAR 0.3. */
export const NEAR_N6 = 0.3;

/** With readers on the person reads N6, and better than without them. */
function readersWork(nv: EyeAcuity, readers: EyeAcuity): boolean {
  const e = effectiveLogMAR(readers);
  return !readers.worse && e <= NEAR_N6 + EPS && e < effectiveLogMAR(nv) - EPS;
}

/** Small print is hard and the readers tried in the re-test did not change that: their power is no recommendation. */
export function readersFailed(m: Readonly<Record<string, number | string>>): boolean {
  const nv = decodeAcuity(m.nv);
  const readers = decodeAcuity(m.nr);
  return !!nv && !!readers && effectiveLogMAR(nv) > NEAR_N6 + EPS && !readersWork(nv, readers);
}

/**
 * What may be said about the suggested readers, from a stored near result: the result screen, the overall verdict and
 * a scanned card all ask here, so none of them promises more than the check found.
 *   maybe  = small print is fine already, weak readers could make it easier
 *   likely = small print is hard and readers are the usual fix, or they helped in the re-test
 *   null   = none suggested, they did not help, or even the largest print was too small (eye check first)
 */
export function readersOutlook(
  status: Status,
  m: Readonly<Record<string, number | string>>,
): { add: number; outlook: 'maybe' | 'likely' } | null {
  const add = Number(m.add);
  const nv = decodeAcuity(m.nv);
  if (status === 'inconclusive' || !nv || !(add > 0)) return null;
  if (effectiveLogMAR(nv) <= NEAR_N6 + EPS) return { add, outlook: 'maybe' };
  const readers = decodeAcuity(m.nr);
  return (readers ? readersWork(nv, readers) : !nv.worse) ? { add, outlook: 'likely' } : null;
}

export interface NearInput {
  /** Both-eyes near acuity at 40 cm, with usual glasses if any. */
  nv: EyeAcuity;
  age: number;
  calibrated: boolean;
  /** Wore their usual glasses during the test. */
  glasses: boolean;
  /** Re-test with ready-made readers on. */
  readers?: EyeAcuity;
}

export interface NearTriage extends Triage {
  /** Suggested ready-made readers power (D), 0 = none. */
  add: number;
}

export function triageNear(i: NearInput): NearTriage {
  const add = estimateReadingAdd(i.age, i.nv);
  if (screenLimited(i.nv, NEAR_N6)) {
    return { status: 'inconclusive', summary: 'result.screen', advice: ['advice.screen'], add: 0 };
  }
  const e = effectiveLogMAR(i.nv);
  const poor = e > NEAR_N6 + EPS;
  const b = builder('pass', add > 0 ? 'result.passAdd' : 'result.pass');

  if (i.nv.worse) {
    b.raise('refer', 'result.cantRead');
    b.add('advice.eyeCheck');
  } else if (poor && i.age >= PRESBYOPIA_MIN_AGE) {
    b.raise('monitor', 'result.presbyopia');
    b.add('advice.readers');
  } else if (poor) {
    b.raise('refer', 'result.young');
    b.add('advice.young');
  } else if (add > 0) {
    b.add('advice.readersOptional');
  }
  if (poor && i.glasses) b.add('advice.glassesOld');

  if (i.readers) {
    if (readersWork(i.nv, i.readers)) {
      if (b.t.status === 'monitor') b.t.summary = 'result.readersOk';
      b.add('advice.readersWork');
    } else if (poor) {
      b.raise('refer', 'result.readersNo');
      // tried and did not help: never send the person out to buy them
      b.t.advice = b.t.advice.filter((a) => a !== 'advice.readers');
      b.add('advice.eyeCheck');
    }
  }

  if (!i.calibrated) {
    b.raise('monitor', 'result.notCalibrated');
    b.add('advice.notCalibrated');
  }
  if (i.nv.capped && i.nv.logMAR > EPS) b.add('advice.capped');
  if (i.age >= 40) b.add('advice.recheck');
  return { ...b.t, add };
}

/** Offer the pinhole re-test for an eye worse than 6/12 (WHO mild impairment or worse). */
export function needsPinhole(e: EyeAcuity): boolean {
  return effectiveLogMAR(e) > LOGMAR_6_12 + EPS;
}

/**
 * "Move closer" re-test (cf. clinical practice: an eye that cannot read the top line at the chart distance is
 * re-tested at a shorter distance and recorded as e.g. 1/60).
 * A phone cannot draw a 6/60 letter at 3 m on every screen: then the largest letter shown is smaller than 6/60 and a
 * person who fails it could never reach "worse than 6/60" (urgent). Such an eye is re-tested at 1 m, where the same
 * screen can draw much larger letters (logMAR scales with log10 of distance).
 */
export const CLOSER_DISTANCE_M = 1;

/** Failed the largest letter shown, and that letter was smaller than 6/60 → offer the 1 m re-test. */
export function needsCloserRetest(e: EyeAcuity, distanceM: number): boolean {
  return e.worse && e.logMAR < LOGMAR_6_60 - EPS && distanceM > CLOSER_DISTANCE_M + EPS;
}

/** logMAR of the same physical letter seen from `toM` instead of `fromM` (closer → larger angle → higher logMAR). */
export function logMARAtDistance(logMAR: number, fromM: number, toM: number): number {
  return logMAR + Math.log10(fromM / toM);
}

/**
 * First line of the 1 m re-test: the failed letter converted to 1 m, but at least 6/60 (so failing it means
 * "worse than 6/60") and at most 3/60 (the blindness limit — no need to go larger).
 */
export function closerStart(failedLogMAR: number, distanceM: number): number {
  const converted = logMARAtDistance(failedLogMAR, distanceM, CLOSER_DISTANCE_M);
  return r1(Math.min(r1(LOGMAR_3_60), Math.max(LOGMAR_6_60, converted)));
}

/**
 * Combine the full-distance result with the 1 m re-test. Never report the eye better than the full-distance test
 * showed (a short-sighted eye sees better up close): the worse of the two wins; on a tie the 1 m result is kept
 * because it is the more exact one.
 */
export function combineCloser(atDistance: EyeAcuity, atCloser: EyeAcuity): EyeAcuity {
  return effectiveLogMAR(atCloser) >= effectiveLogMAR(atDistance) - EPS ? atCloser : atDistance;
}
