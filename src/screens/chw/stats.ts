import type { Screening, Status, TestId } from '../../core/types';
import { needsReferral, screeningWorst } from '../triage';

/** Aggregates for the community health worker dashboard. Pure functions — unit tested. */

export const STATUSES: readonly Status[] = ['pass', 'monitor', 'refer', 'urgent', 'inconclusive'];

export type StatusCounts = Record<Status, number>;
const zero = (): StatusCounts => ({ pass: 0, monitor: 0, refer: 0, urgent: 0, inconclusive: 0 });

export interface PlaceStats {
  /** Display name (first spelling seen); '' = no place recorded. */
  place: string;
  people: number;
  needReferral: number;
}

export interface RegisterStats {
  people: number;
  needReferral: number;
  /** 0–100, rounded. */
  referralPct: number;
  perTest: Record<TestId, StatusCounts>;
  perPlace: PlaceStats[];
}

export const placeKey = (p: string | undefined) => (p ?? '').trim().toLocaleLowerCase();

export function computeStats(list: Screening[], testIds: readonly TestId[]): RegisterStats {
  const perTest = Object.fromEntries(testIds.map((id) => [id, zero()])) as Record<TestId, StatusCounts>;
  const places = new Map<string, PlaceStats>();
  let need = 0;
  for (const s of list) {
    const refer = needsReferral(screeningWorst(s));
    if (refer) need++;
    for (const id of testIds) {
      const r = s.results[id];
      if (r) perTest[id][r.status]++;
    }
    const key = placeKey(s.person.place);
    const ps = places.get(key) ?? { place: (s.person.place ?? '').trim(), people: 0, needReferral: 0 };
    ps.people++;
    if (refer) ps.needReferral++;
    places.set(key, ps);
  }
  const perPlace = [...places.values()].sort((a, b) => b.people - a.people || a.place.localeCompare(b.place));
  return {
    people: list.length,
    needReferral: need,
    referralPct: list.length ? Math.round((need / list.length) * 100) : 0,
    perTest,
    perPlace,
  };
}

export interface RegisterFilter {
  query?: string;
  status?: Status | 'all';
  /** placeKey() of a place, or undefined for all. */
  place?: string;
}

/** Search by name / place / id, filter by overall (worst) status and place. Keeps the input order. */
export function filterScreenings(list: Screening[], f: RegisterFilter): Screening[] {
  const q = (f.query ?? '').trim().toLocaleLowerCase();
  return list.filter((s) => {
    if (f.status && f.status !== 'all' && screeningWorst(s) !== f.status) return false;
    if (f.place !== undefined && placeKey(s.person.place) !== f.place) return false;
    if (!q) return true;
    const hay = `${s.person.name ?? ''} ${s.person.place ?? ''} ${s.id}`.toLocaleLowerCase();
    return hay.includes(q);
  });
}
