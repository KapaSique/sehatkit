import { describe, expect, it } from 'vitest';
import { wholeNumber } from './text';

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
