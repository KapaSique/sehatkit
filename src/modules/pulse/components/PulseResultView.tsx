import type { TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { heartRateRange } from '../logic/triage';
import { Gauge } from './shared';
import '../pulse.css';

/** Heart rate on a scale: slow (refer) · a bit slow (monitor) · normal · a bit fast (monitor) · fast (refer). */
export function PulseGauge({ bpm, lo, hi, mlo, mhi }: { bpm: number; lo: number; hi: number; mlo: number; mhi: number }) {
  const t = useT('pulse');
  const min = Math.min(30, bpm - 5);
  const max = Math.max(mhi + 40, bpm + 10);
  return (
    <Gauge
      value={bpm}
      min={min}
      max={max}
      valueLabel={t('gauge.value', { bpm })}
      ariaLabel={t('gauge.aria', { bpm, lo, hi })}
      zones={[
        { from: min, to: mlo, tone: 'refer', label: t('gauge.low') },
        { from: mlo, to: lo, tone: 'monitor', label: '' },
        { from: lo, to: hi, tone: 'pass', label: t('gauge.normal') },
        { from: hi, to: mhi, tone: 'monitor', label: '' },
        { from: mhi, to: max, tone: 'refer', label: t('gauge.high') },
      ]}
    />
  );
}

export function PulseResultView({ result }: { result: TestResult }) {
  const t = useT('pulse');
  const m = result.metrics;
  const p = result.summaryParams ?? {};
  const fallback = heartRateRange();
  const num = (v: unknown, d: number) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
  const bpm = m.bpm === undefined ? null : Number(m.bpm);
  return (
    <div className="pulse-rv">
      {bpm != null ? (
        <PulseGauge
          bpm={bpm}
          lo={num(p.lo, fallback.passLo)}
          hi={num(p.hi, fallback.passHi)}
          mlo={num(p.mlo, fallback.monLo)}
          mhi={num(p.mhi, fallback.monHi)}
        />
      ) : (
        <p className="pulse-rv__none">{t('rv.notDone')}</p>
      )}
      {Number(m.irr) === 1 && <p className="pulse-rv__irr">〰️ {t('rv.irr')}</p>}
      <p className="pulse-rv__meta">
        {t('rv.quality', { q: num(m.q, 0) })} · {Number(m.rest) === 1 ? t('rv.rest') : t('rv.notRest')}
      </p>
    </div>
  );
}
