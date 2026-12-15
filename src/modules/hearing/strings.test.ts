import { describe, expect, it } from 'vitest';
import en from './strings/en';
import { WHO_GRADES } from './logic/grading';

describe('hearing strings', () => {
  it('has a label and a summary for every WHO grade', () => {
    for (const g of WHO_GRADES) {
      expect(en[`grade.${g.grade}`]).toBeTruthy();
      if (g.grade !== 'normal') expect(en[`sum.grade.${g.grade}`]).toBeTruthy();
    }
  });
});
