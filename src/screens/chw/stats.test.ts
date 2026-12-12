import { describe, expect, it } from 'vitest';
import type { Screening, Status, TestId } from '../../core/types';
import { computeStats, filterScreenings, placeKey } from './stats';

let n = 0;
function mk(name: string, place: string | undefined, results: Partial<Record<TestId, Status>>): Screening {
  n++;
  return {
    id: `s${n}`,
    startedAt: 0,
    updatedAt: 0,
    person: { id: `p${n}`, name, place, createdAt: 0 },
    results: Object.fromEntries(
      Object.entries(results).map(([id, status]) => [id, { testId: id as TestId, status, completedAt: 0, summary: 'k', metrics: {} }]),
    ),
  };
}

const list = [
  mk('Amina', 'Camp 4', { vision: 'refer', hearing: 'pass' }),
  mk('Bilal', 'camp 4 ', { vision: 'pass' }),
  mk('Chen', 'School', { breath: 'urgent' }),
  mk('Dina', undefined, { hearing: 'monitor' }),
];

describe('computeStats', () => {
  const s = computeStats(list, ['vision', 'hearing', 'breath']);
  it('counts people and referral share', () => {
    expect(s.people).toBe(4);
    expect(s.needReferral).toBe(2);
    expect(s.referralPct).toBe(50);
  });
  it('counts statuses per test', () => {
    expect(s.perTest.vision).toEqual({ pass: 1, monitor: 0, refer: 1, urgent: 0, inconclusive: 0 });
    expect(s.perTest.hearing.monitor).toBe(1);
    expect(s.perTest.breath.urgent).toBe(1);
  });
  it('groups places case- and space-insensitively', () => {
    expect(s.perPlace[0]).toEqual({ place: 'Camp 4', people: 2, needReferral: 1 });
    expect(s.perPlace.map((p) => p.place)).toContain('');
  });
  it('handles an empty register', () => {
    expect(computeStats([], ['vision']).referralPct).toBe(0);
  });
});

describe('filterScreenings', () => {
  it('searches names and places', () => {
    expect(filterScreenings(list, { query: 'ami' }).map((s) => s.person.name)).toEqual(['Amina']);
    expect(filterScreenings(list, { query: 'CAMP' })).toHaveLength(2);
  });
  it('filters by worst status and place', () => {
    expect(filterScreenings(list, { status: 'urgent' }).map((s) => s.person.name)).toEqual(['Chen']);
    expect(filterScreenings(list, { place: placeKey('Camp 4') })).toHaveLength(2);
    expect(filterScreenings(list, { place: '' }).map((s) => s.person.name)).toEqual(['Dina']);
    expect(filterScreenings(list, { status: 'all' })).toHaveLength(4);
  });
});
