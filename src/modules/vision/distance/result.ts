import type { Calibration } from '../../../core/calibration';
import type { TestResult } from '../../../core/types';
import { r1 } from '../logic/acuity';
import { encodeAcuity, type EyeAcuity } from '../logic/staircase';
import { triageDistance } from '../logic/triage';
import { acuityText } from './format';

export type EyeSide = 'right' | 'left';
export type PerEye = Partial<Record<EyeSide, EyeAcuity>>;

/**
 * "Yes" to sudden loss of sight, eye pain or an eye injury, asked before the test: urgent whatever the letters would
 * show, and no test, because it would have the person cover an eye that may be hurt.
 */
export function dangerSignResult(): TestResult {
  return {
    testId: 'vision',
    status: 'urgent',
    completedAt: Date.now(),
    summary: 'result.danger',
    metrics: { ds: 1 },
    advice: ['advice.danger'],
  };
}

/** Builds the TestResult for the referral card / register. */
export function buildDistanceResult(
  eyes: Record<EyeSide, EyeAcuity>,
  pinhole: PerEye,
  distanceM: number,
  cal: Calibration,
  age: number | undefined,
  /** Some eye was re-tested at 1 m because the screen could not draw a 6/60 letter at the full distance. */
  closer = false,
): TestResult {
  const calibrated = cal.method === 'card';
  const tri = triageDistance({ right: eyes.right, left: eyes.left, age, calibrated, pinhole });
  const metrics: TestResult['metrics'] = {
    r: encodeAcuity(eyes.right),
    l: encodeAcuity(eyes.left),
    d: r1(distanceM),
    cal: calibrated ? 1 : 0,
  };
  if (closer) metrics.m1 = 1;
  if (pinhole.right || pinhole.left) {
    metrics.ph = tri.advice.includes('advice.pinholeHelps') ? 1 : 0;
    if (pinhole.right) metrics.pr = encodeAcuity(pinhole.right);
    if (pinhole.left) metrics.pl = encodeAcuity(pinhole.left);
  }
  return {
    testId: 'vision',
    status: tri.status,
    completedAt: Date.now(),
    summary: tri.summary,
    summaryParams: { r: acuityText(eyes.right), l: acuityText(eyes.left) },
    metrics,
    advice: tri.advice,
  };
}
