/**
 * Red-flag questions, asked BEFORE any tones. They shape the result even if the tones look fine:
 * - sudden: sudden sensorineural hearing loss is an otological emergency — steroid treatment works best when started
 *   early, ideally within 72 hours (AAO-HNS Clinical Practice Guideline: Sudden Hearing Loss, 2019) → urgent.
 * - pain: ear pain, discharge or fever suggests infection (otitis media / externa). WHO IMCI treats ear problems in
 *   children with priority because complications (mastoiditis, meningitis) progress faster → urgent for children,
 *   refer for adults.
 * - tinnitus: ringing in ONE ear only can be a sign of a retrocochlear cause (e.g. vestibular schwannoma) → refer.
 * - dizzy: vertigo with hearing symptoms (Ménière's disease, labyrinthitis) → refer.
 */
import type { Status } from '../../../core/types';

export type RedFlagId = 'sudden' | 'pain' | 'tinnitus' | 'dizzy';

/** Order shown to the user, and one-letter codes for the QR metrics. */
export const RED_FLAGS: { id: RedFlagId; code: string }[] = [
  { id: 'sudden', code: 's' },
  { id: 'pain', code: 'p' },
  { id: 'tinnitus', code: 't' },
  { id: 'dizzy', code: 'd' },
];

export type RedFlagAnswers = Partial<Record<RedFlagId, boolean>>;

/** Age below which ear pain / discharge / fever is treated as urgent (conservative; IMCI targets under-5s). */
export const CHILD_AGE_LIMIT = 15;

/** Compact code, e.g. "sp" for sudden + pain, "0" when none. */
export function redFlagCode(a: RedFlagAnswers): string {
  const s = RED_FLAGS.filter((f) => a[f.id]).map((f) => f.code).join('');
  return s || '0';
}

export function parseRedFlagCode(code: string): RedFlagAnswers {
  const out: RedFlagAnswers = {};
  for (const f of RED_FLAGS) if (code.includes(f.code)) out[f.id] = true;
  return out;
}

export interface RedFlagTriage {
  /** null = no red flag answered yes. */
  status: Status | null;
  /** Summary key for the most important red flag, or null. */
  summary: string | null;
  advice: string[];
}

export function redFlagTriage(a: RedFlagAnswers, age?: number): RedFlagTriage {
  const child = age !== undefined && age < CHILD_AGE_LIMIT;
  const advice: string[] = [];
  let status: Status | null = null;
  let summary: string | null = null;

  if (a.sudden) {
    status = 'urgent';
    summary = 'sum.sudden';
    advice.push('adv.sudden');
  }
  if (a.pain) {
    if (child && status !== 'urgent') {
      status = 'urgent';
      summary = 'sum.earInfectionChild';
    } else if (!status) {
      status = 'refer';
      summary = 'sum.earInfection';
    }
    advice.push('adv.earInfection');
  }
  if (a.tinnitus) {
    status ??= 'refer';
    summary ??= 'sum.redflag';
    advice.push('adv.tinnitus');
  }
  if (a.dizzy) {
    status ??= 'refer';
    summary ??= 'sum.redflag';
    advice.push('adv.dizzy');
  }
  return { status, summary, advice };
}
