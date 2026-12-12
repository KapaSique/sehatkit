import type { TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { Gauge } from '../../pulse/components/shared';
import { BORDERLINE, fastThreshold, isUnder5, slowThreshold } from '../logic/triage';
import '../breath.css';

/** Breathing rate on a scale with the age-specific slow / normal / close / fast zones. */
export function BreathGauge({ rate, ageMonths }: { rate: number; ageMonths: number }) {
  const t = useT('breath');
  const fast = fastThreshold(ageMonths);
  const slow = slowThreshold(ageMonths);
  const max = Math.max(Math.round(fast * 1.5), rate + 6);
  return (
    <Gauge
      value={rate}
      min={0}
      max={max}
      valueLabel={t('gauge.value', { rate })}
      ariaLabel={t('gauge.aria', { rate, limit: fast })}
      zones={[
        { from: 0, to: slow, tone: 'refer', label: t('gauge.slow') },
        { from: slow, to: fast - BORDERLINE, tone: 'pass', label: t('gauge.normal') },
        { from: fast - BORDERLINE, to: fast, tone: 'monitor', label: t('gauge.border') },
        { from: fast, to: max, tone: isUnder5(ageMonths) ? 'urgent' : 'refer', label: t('gauge.fast') },
      ]}
    />
  );
}

export function ageLabel(t: (k: string, p?: Record<string, string | number>) => string, ageMonths: number): string {
  if (ageMonths < 1) return t('age.m0');
  if (ageMonths < 12) return t('age.mAria', { n: ageMonths });
  if (ageMonths >= 156) return t('age.adult');
  return t('age.yAria', { n: Math.floor(ageMonths / 12) });
}

export function BreathResultView({ result }: { result: TestResult }) {
  const t = useT('breath');
  const br = result.metrics.br;
  const am = Number(result.metrics.am ?? 0);
  const mode = String(result.metrics.mode ?? '');
  return (
    <div className="breath-rv">
      {result.metrics.ds === 1 && <p className="breath-rv__danger">⚠️ {t('rv.danger')}</p>}
      {br !== undefined && <BreathGauge rate={Number(br)} ageMonths={am} />}
      <p className="breath-rv__meta">
        {t('rv.age', { age: ageLabel(t, am) })}
        {mode === 't' || mode === 'a' ? ` · ${t(`rv.mode.${mode}`)}` : ''}
      </p>
    </div>
  );
}
