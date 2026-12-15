import type { Calibration } from '../../../core/calibration';
import type { TestResult } from '../../../core/types';
import { nPoint } from '../logic/acuity';
import { formatAdd } from '../logic/readingAdd';
import { encodeAcuity, type EyeAcuity } from '../logic/staircase';
import { triageNear } from '../logic/triage';

/** Builds the TestResult for the referral card / register. */
export function buildNearResult(
  nv: EyeAcuity,
  age: number,
  glasses: boolean,
  cal: Calibration,
  readers?: EyeAcuity,
): TestResult {
  const calibrated = cal.method === 'card';
  const tri = triageNear({ nv, age, calibrated, glasses, readers });
  const metrics: TestResult['metrics'] = {
    nv: encodeAcuity(nv),
    add: tri.add,
    age: Math.round(age),
    gl: glasses ? 1 : 0,
    cal: calibrated ? 1 : 0,
  };
  if (readers) metrics.nr = encodeAcuity(readers);
  return {
    testId: 'near',
    status: tri.status,
    completedAt: Date.now(),
    summary: tri.summary,
    summaryParams: { n: nPoint(nv.logMAR), p: formatAdd(tri.add) },
    metrics,
    advice: tri.advice,
  };
}
