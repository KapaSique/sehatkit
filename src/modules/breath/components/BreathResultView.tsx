import { TriangleAlert } from 'lucide-react';
import type { TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { STROKE } from '../../../ui/icons';
import { Gauge } from '../../pulse/components/shared';
import { ageLabel } from '../format';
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

/** A metric that may be missing (e.g. dropped from a size-limited QR referral) — never default it to a fake value. */
const num = (v: number | string | undefined): number | undefined => {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export function BreathResultView({ result }: { result: TestResult }) {
  const t = useT('breath');
  const br = num(result.metrics.br);
  const am = num(result.metrics.am);
  const mode = String(result.metrics.mode ?? '');
  const showMode = mode === 't' || mode === 'a';
  return (
    <div className="breath-rv">
      {result.metrics.ds === 1 && (
        <p className="breath-rv__danger">
          <TriangleAlert size={18} strokeWidth={STROKE} aria-hidden="true" />
          {t('rv.danger')}
        </p>
      )}
      {/* the zones depend on age: without it only the plain rate is shown */}
      {br !== undefined && am !== undefined && <BreathGauge rate={br} ageMonths={am} />}
      {br !== undefined && am === undefined && <p className="breath-rv__meta">{t('gauge.value', { rate: br })}</p>}
      {(am !== undefined || showMode) && (
        <p className="breath-rv__meta">
          {am !== undefined && t('rv.age', { age: ageLabel(t, am) })}
          {am !== undefined && showMode && ' · '}
          {showMode && t(`rv.mode.${mode}`)}
        </p>
      )}
    </div>
  );
}
