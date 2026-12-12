import type { Status } from '../../../core/types';
import type { PlateKind } from './plate';

/**
 * Scoring of the colour plates.
 * - Demo plate missed → the screen, the light or the task was the problem → inconclusive (retry).
 * - ≥ 2 red-green plates missed → likely red-green colour deficiency (congenital, ~8 % of males, ~0.5 % of
 *   females). Not treatable, so "monitor": practical advice for school, work and safety. The type tendency comes
 *   from WHICH plates failed: protan plates vary only L-cone signal, deutan plates only M-cone signal.
 * - ≥ 2 blue-yellow (tritan) plates missed → possible blue-yellow deficiency. Congenital tritan defects are rare
 *   (~1 in 10 000); in adults they are often ACQUIRED (diabetic retinopathy, glaucoma, cataract, medicines), so
 *   we refer. With 1 of 2 missed, a third tie-break plate is shown (see `needsTritanTieBreak`).
 * Uncalibrated screens make all of this indicative only — the UI says so.
 */

export interface PlateAnswer {
  kind: PlateKind;
  /** 1 = easiest (strongest colour difference), 3 = faintest. */
  level: number;
  correct: boolean;
}

export type ColorType = 'p' | 'd' | 't' | 'n';

export interface ColorOutcome {
  status: Status;
  summary: string;
  advice: string[];
  demoFailed: boolean;
  rgErrors: number;
  protanErrors: number;
  deutanErrors: number;
  tritanErrors: number;
  type: ColorType;
}

export const RG_ERROR_LIMIT = 2;
export const TRITAN_ERROR_LIMIT = 2;

const count = (a: PlateAnswer[], kind: PlateKind) => a.filter((x) => x.kind === kind && !x.correct).length;
/** Misses on easy plates say more about the deficiency than misses on faint plates. */
const weighted = (a: PlateAnswer[], kind: PlateKind) =>
  a.filter((x) => x.kind === kind && !x.correct).reduce((s, x) => s + (4 - x.level), 0);

/** After the main sequence: exactly one of the first two tritan plates missed → show a tie-breaker. */
export function needsTritanTieBreak(answers: PlateAnswer[]): boolean {
  const tritan = answers.filter((a) => a.kind === 'tritan');
  return tritan.length === 2 && tritan.filter((a) => !a.correct).length === 1;
}

export function classifyColor(answers: PlateAnswer[]): ColorOutcome {
  const demoFailed = answers.some((a) => a.kind === 'demo' && !a.correct);
  const protanErrors = count(answers, 'protan');
  const deutanErrors = count(answers, 'deutan');
  const tritanErrors = count(answers, 'tritan');
  const rgErrors = protanErrors + deutanErrors;
  const base = { demoFailed, rgErrors, protanErrors, deutanErrors, tritanErrors };

  if (demoFailed) {
    return {
      ...base,
      status: 'inconclusive',
      summary: 'result.inconclusive',
      advice: ['advice.screen', 'advice.retry'],
      type: 'n',
    };
  }

  const rg = rgErrors >= RG_ERROR_LIMIT;
  const tritan = tritanErrors >= TRITAN_ERROR_LIMIT;
  const pw = weighted(answers, 'protan');
  const dw = weighted(answers, 'deutan');
  // Tie → report deutan tendency (≈ 3 of 4 red-green deficiencies are deutan) but use a type-neutral summary.
  const rgType: ColorType = pw > dw ? 'p' : 'd';
  const rgSummary = pw === dw ? 'result.rg' : pw > dw ? 'result.protan' : 'result.deutan';
  const rgAdvice = ['advice.rgCommon', 'advice.rgSchool', 'advice.rgSafety', 'advice.rgCareers', 'advice.confirm'];

  if (tritan) {
    return {
      ...base,
      status: 'refer',
      summary: rg ? 'result.both' : 'result.tritan',
      advice: ['advice.tritanRefer', 'advice.tritanCauses', ...(rg ? ['advice.rgSchool'] : []), 'advice.calibration'],
      type: 't',
    };
  }
  if (rg) {
    return { ...base, status: 'monitor', summary: rgSummary, advice: [...rgAdvice, 'advice.calibration'], type: rgType };
  }
  return { ...base, status: 'pass', summary: 'result.normal', advice: ['advice.normal', 'advice.calibration'], type: 'n' };
}
