import { describe, expect, it } from 'vitest';
import type { Screening } from '../../core/types';
import { csvCell, registerToCsv, toCsv } from './csv';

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
});
