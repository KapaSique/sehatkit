import { describe, expect, it } from 'vitest';
import { translate } from '../../i18n';
import { triageBreath } from '../../modules/breath/logic/triage';
import { getModule, MODULES } from '../../modules/registry';
import { buildDistanceResult } from '../../modules/vision/distance/result';
import { buildNearResult } from '../../modules/vision/near/result';
import { overallVerdict } from '../triage';
import { decodeReferral, encodeReferral, MAX_PAYLOAD } from './codec';
import { SAMPLE } from './sample';

const eye = (logMAR: number) => ({ logMAR, worse: false, capped: false });
const card = { pxPerMm: 6, method: 'card', at: 1 } as const;
const of = (id: string) => SAMPLE.results.find((r) => r.testId === id)!;

describe('the sample person', () => {
  it('has all six checks, with a summary the app can show', () => {
    expect(SAMPLE.results.map((r) => r.testId)).toEqual(MODULES.map((m) => m.id));
    for (const r of SAMPLE.results) {
      const text = translate('en', getModule(r.testId)!.ns, r.summary!, r.summaryParams);
      expect(text, r.testId).not.toBe(r.summary);
      expect(text, r.testId).not.toMatch(/\{\w+\}/);
    }
  });

  it('holds what the modules themselves would store', () => {
    expect(buildDistanceResult({ right: eye(0), left: eye(0.1) }, {}, 2, card, 52)).toMatchObject(of('vision'));
    expect(buildNearResult(eye(0.5), 52, false, card)).toMatchObject(of('near'));
    const breath = triageBreath({ rate: 16, ageMonths: 624, dangerSign: false });
    expect(breath).toMatchObject({ status: of('breath').status, summary: of('breath').summary, threshold: of('breath').summaryParams?.limit });
  });

  it('ends in a referral with the glasses named', () => {
    const v = overallVerdict(SAMPLE.results, MODULES.length)!;
    expect(v.status).toBe('refer');
    expect(v.lines.map((l) => l.key)).toContain('near:res.addLead');
  });

  it('stays marked as an example after a trip through the QR code', () => {
    const payload = encodeReferral(SAMPLE);
    expect(payload.length).toBeLessThanOrEqual(MAX_PAYLOAD);
    expect(decodeReferral(payload)?.example).toBe(true);
    const { example: _, ...real } = SAMPLE;
    expect(decodeReferral(encodeReferral(real))?.example).toBeUndefined();
  });
});
