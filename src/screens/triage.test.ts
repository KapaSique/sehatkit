import { describe, expect, it } from 'vitest';
import { ageLabel, needsReferral, overallVerdict, screeningWorst, severity, worstStatus } from './triage';
import type { Status, TestId, TestResult } from '../core/types';

describe('triage', () => {
  it('orders severity urgent > refer > monitor > inconclusive > pass', () => {
    expect(severity('urgent')).toBeGreaterThan(severity('refer'));
    expect(severity('refer')).toBeGreaterThan(severity('monitor'));
    expect(severity('monitor')).toBeGreaterThan(severity('inconclusive'));
    expect(severity('inconclusive')).toBeGreaterThan(severity('pass'));
  });

  it('finds the worst status', () => {
    expect(worstStatus([])).toBeNull();
    expect(worstStatus(['pass', 'pass'])).toBe('pass');
    expect(worstStatus(['pass', 'inconclusive'])).toBe('inconclusive');
    expect(worstStatus(['monitor', 'urgent', 'refer'])).toBe('urgent');
  });

  it('works on a screening', () => {
    const r = (status: 'pass' | 'refer') => ({ testId: 'vision' as const, status, completedAt: 0, summary: 'x', metrics: {} });
    expect(screeningWorst({ results: {} })).toBeNull();
    expect(screeningWorst({ results: { vision: r('pass'), hearing: { ...r('refer'), testId: 'hearing' } } })).toBe('refer');
  });

  it('flags referral', () => {
    expect(needsReferral('urgent')).toBe(true);
    expect(needsReferral('refer')).toBe(true);
    expect(needsReferral('monitor')).toBe(false);
    expect(needsReferral(null)).toBe(false);
  });

  it('labels ages in months for babies', () => {
    expect(ageLabel(undefined)).toBeNull();
    expect(ageLabel(0.5)).toEqual({ key: 'age.months', n: 6 });
    expect(ageLabel(1.99)).toEqual({ key: 'age.months', n: 24 });
    expect(ageLabel(34.7)).toEqual({ key: 'age.years', n: 34 });
  });
});

describe('overall verdict', () => {
  const ids = ['vision', 'near', 'hearing', 'color', 'breath', 'pulse'] as const;
  const res = (testId: TestId, status: Status, metrics: TestResult['metrics'] = {}, summary?: string) => ({ testId, status, metrics, summary });
  const all = (over: Partial<Record<TestId, ReturnType<typeof res>>> = {}) => ids.map((id) => over[id] ?? res(id, 'pass'));
  const keys = (v: ReturnType<typeof overallVerdict>) => v?.lines.map((l) => l.key);
  const readers = res('near', 'monitor', { nv: 0.5, add: 2 }, 'result.presbyopia');

  it('has nothing to say without results', () => {
    expect(overallVerdict([], 6)).toBeNull();
  });

  it('says "all looks fine" only when every check is done', () => {
    expect(overallVerdict(all(), 6)).toMatchObject({ status: 'pass', partial: false, title: 'overall.pass.title' });
    for (let done = 1; done < 6; done++) {
      const v = overallVerdict(all().slice(0, done), 6);
      expect(v).toEqual({
        status: 'pass',
        partial: true,
        title: 'overall.partial.title',
        lines: [{ key: 'overall.partial.next', params: { done, left: 6 - done } }],
      });
    }
  });

  it('names the reading glasses next to "nothing serious was found"', () => {
    expect(overallVerdict(all({ near: readers }), 6)?.lines).toEqual([
      { key: 'near:res.addLead', params: { p: '+2.00' } },
      { key: 'overall.monitor.next' },
    ]);
    expect(keys(overallVerdict([readers], 6))).toEqual(['near:res.addLead', 'overall.monitor.next', 'overall.partial.next']);
  });

  it('keeps the visit to a health worker first', () => {
    expect(keys(overallVerdict(all({ near: readers, hearing: res('hearing', 'refer') }), 6))).toEqual(['overall.refer.next', 'near:res.addLead']);
    expect(keys(overallVerdict([readers, res('pulse', 'urgent')], 6))).toEqual(['overall.urgent.next']);
  });

  it('promises no glasses the near check did not suggest', () => {
    const lines = (r: ReturnType<typeof res>) => keys(overallVerdict(all({ near: r }), 6));
    expect(lines(res('near', 'pass', { nv: 0.3, add: 1 }, 'result.passAdd'))).toEqual(['overall.pass.next']);
    expect(lines(res('near', 'monitor', { nv: 0.5, add: 0 }))).toEqual(['overall.monitor.next']);
    expect(lines(res('near', 'monitor', {}))).toEqual(['overall.monitor.next']);
    expect(lines(res('near', 'monitor', { nv: 0.3, add: 1 }, 'result.notCalibrated'))).toEqual(['overall.monitor.next']);
    expect(lines(res('near', 'refer', { nv: 0.5, nr: 0.5, add: 2.5 }, 'result.readersNo'))).toEqual(['overall.refer.next']);
  });

  it('an unfinished check is not called fine', () => {
    expect(overallVerdict([res('pulse', 'inconclusive')], 6)).toMatchObject({ partial: false, title: 'overall.inconclusive.title' });
  });
});
