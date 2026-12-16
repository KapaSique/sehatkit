import { describe, expect, it } from 'vitest';
import { decodeReferral, encodeReferral } from '../../../screens/referral/codec';
import visionStrings from '../strings/vision/en';
import { dangerSignResult } from './result';

describe('danger sign before the distance test', () => {
  const r = dangerSignResult();

  it('is urgent, says why, and reports no eye as tested', () => {
    expect(r.status).toBe('urgent');
    for (const k of [r.summary, ...r.advice!]) expect(visionStrings[k], k).toBeTruthy();
    expect(r.metrics).toEqual({ ds: 1 });
  });

  it('reaches the health worker through the QR code', () => {
    const back = decodeReferral(encodeReferral({ date: 0, results: [r] }));
    expect(back?.results[0]).toMatchObject({ testId: 'vision', status: 'urgent', summary: 'result.danger', metrics: { ds: 1 } });
  });
});
