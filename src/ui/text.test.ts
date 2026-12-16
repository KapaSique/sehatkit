import { describe, expect, it } from 'vitest';
import { wholeNumber, wholeNumberTyped } from './text';

describe('wholeNumber', () => {
  it('keeps completed years and never joins digits across a point', () => {
    expect(wholeNumber('4.5')).toBe('4');
    expect(wholeNumber('4,5')).toBe('4');
    expect(wholeNumber('45')).toBe('45');
    expect(wholeNumber('1205')).toBe('120');
    expect(wholeNumber('1e2')).toBe('1');
    expect(wholeNumber('-3')).toBe('');
    expect(wholeNumber('')).toBe('');
  });
});

describe('wholeNumberTyped', () => {
  it('keeps the separator, so a decimal typed key by key never becomes a larger number', () => {
    const type = (keys: string) => [...keys].reduce((shown, k) => wholeNumberTyped(shown + k), '');
    for (const keys of ['4,5', '4.5', '4٫5', '۴،۵']) expect(wholeNumber(type(keys)), keys).toBe('4');
    expect(type('4,5')).toBe('4,');
    expect(type('45')).toBe('45');
    expect(type(',5')).toBe('5');
    expect(type('abc')).toBe('');
  });

  it('reads the digits of Arabic, Urdu and Hindi keyboards', () => {
    expect(['٤٥', '۴۵', '४५'].map(wholeNumberTyped)).toEqual(['45', '45', '45']);
  });
});
