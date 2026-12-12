import { describe, expect, it } from 'vitest';
import type { Screening } from '../../core/types';
import { csvCell, csvMetrics, registerToCsv, toCsv } from './csv';

describe('csvCell', () => {
  it('leaves plain values alone', () => {
    expect(csvCell('Amina')).toBe('Amina');
    expect(csvCell(42)).toBe('42');
    expect(csvCell(-3.5)).toBe('-3.5');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell(null)).toBe('');
    expect(csvCell(NaN)).toBe('');
    expect(csvCell(true)).toBe('yes');
  });

  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('Camp 4, Block B')).toBe('"Camp 4, Block B"');
    expect(csvCell('the "big" school')).toBe('"the ""big"" school"');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(csvCell('a\r\nb')).toBe('"a\r\nb"');
    expect(csvCell(' padded ')).toBe('" padded "');
  });

  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('@cmd')).toBe("'@cmd");
  });

  it('keeps unicode', () => {
    expect(csvCell('محمد علی')).toBe('محمد علی');
  });
});

describe('toCsv', () => {
  it('joins rows with CRLF', () => {
    expect(toCsv([['a', 'b,c'], [1, '']])).toBe('a,"b,c"\r\n1,\r\n');
  });
});

describe('registerToCsv', () => {
  const base = { startedAt: 0, updatedAt: new Date(2026, 11, 13, 9, 5).getTime() };
  const list: Screening[] = [
    {
      ...base,
      id: 's1',
      person: { id: 'p1', name: 'Ali, "Jr"', age: 0.5, sex: 'm', place: 'Camp 4', createdAt: 0 },
      results: {
        breath: { testId: 'breath', status: 'urgent', completedAt: 0, summary: 'k', metrics: { rr: 64 } },
      },
    },
    {
      ...base,
      id: 's2',
      person: { id: 'p2', createdAt: 0 },
      results: {
        vision: { testId: 'vision', status: 'pass', completedAt: 0, summary: 'k', metrics: { re: 0.1, le: 0 } },
        breath: { testId: 'breath', status: 'pass', completedAt: 0, summary: 'k', metrics: { rr: 30, q: 'ok' } },
      },
    },
  ];

  it('writes one row per person with status and metric columns', () => {
    const lines = registerToCsv(list, ['vision', 'breath']).trimEnd().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      'id,date,name,age_years,sex,place,overall,needs_referral,tests_done,vision_status,vision_re,vision_le,breath_status,breath_rr,breath_q',
    );
    expect(lines[1]).toBe('s1,2026-12-13 09:05,"Ali, ""Jr""",0.5,m,Camp 4,urgent,yes,1,,,,urgent,64,');
    expect(lines[2]).toBe('s2,2026-12-13 09:05,,,,,pass,no,2,pass,0.1,0,pass,30,ok');
  });

  it('keeps hearing counts (quick) and decibels (full) in separate, explicit columns', () => {
    const hearing = (id: string, metrics: Record<string, number | string>): Screening => ({
      ...base,
      id,
      person: { id, createdAt: 0 },
      results: { hearing: { testId: 'hearing', status: 'refer', completedAt: 0, summary: 'k', metrics } },
    });
    const csv = registerToCsv(
      [
        hearing('q1', { m: 'q', r: 3, l: 1, rt: '111', lt: '010', fp: 0 }),
        hearing('f1', { m: 'f', r: 35, l: 20, rt: '30/35/40/45n/-', lt: '15/20/20/25/-', fp: 0.1 }),
        hearing('n1', { m: 'n', rf: '0' }),
      ],
      ['hearing'],
    );
    const [head, q, f, n] = csv.trimEnd().split('\r\n');
    expect(head).toBe(
      'id,date,name,age_years,sex,place,overall,needs_referral,tests_done,hearing_status,' +
        'hearing_mode,hearing_r_pass_count,hearing_l_pass_count,hearing_r_pta_db,hearing_l_pta_db,' +
        'hearing_r_quick_1k2k4k,hearing_l_quick_1k2k4k,hearing_r_thresholds_db,hearing_l_thresholds_db,hearing_fp,hearing_rf',
    );
    expect(q.endsWith(',refer,quick,3,1,,,YYY,NYN,,,0,')).toBe(true);
    expect(f.endsWith(',refer,full,,,35,20,,,30/35/40/45n/-,15/20/20/25/-,0.1,')).toBe(true);
    expect(n.endsWith(',refer,no_sound,,,,,,,,,,0')).toBe(true);
  });

  it('maps other tests 1:1', () => {
    expect(csvMetrics('pulse', { bpm: 72, irr: 0 })).toEqual({ bpm: 72, irr: 0 });
  });
});
