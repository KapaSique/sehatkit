import { Activity } from 'lucide-react';
import type { TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { STROKE } from '../../../ui/icons';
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

/** A value that may be missing (e.g. dropped from a size-limited QR referral): never replaced by a default. */
const num = (v: unknown): number | undefined => {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export function PulseResultView({ result }: { result: TestResult }) {
  const t = useT('pulse');
  const m = result.metrics;
  const p = result.summaryParams ?? {};
  const bpm = num(m.bpm);
  const [lo, hi, mlo, mhi] = [num(p.lo), num(p.hi), num(p.mlo), num(p.mhi)];
  const q = num(m.q);
  const rest = num(m.rest);
  const meta = [
    q !== undefined ? t('rv.quality', { q }) : '',
    rest !== undefined ? t(rest === 1 ? 'rv.rest' : 'rv.notRest') : '',
  ].filter(Boolean);
  return (
    <div className="pulse-rv">
      {bpm === undefined ? (
        <p className="pulse-rv__none">{t('rv.notDone')}</p>
      ) : lo !== undefined && hi !== undefined && mlo !== undefined && mhi !== undefined ? (
        <PulseGauge bpm={bpm} lo={lo} hi={hi} mlo={mlo} mhi={mhi} />
      ) : (
        // the normal range depends on age: without it, show the plain rate rather than adult zones
        <p className="pulse-rv__meta">{t('gauge.value', { bpm })}</p>
      )}
      {num(m.irr) === 1 && (
        <p className="pulse-rv__irr">
          <Activity size={18} strokeWidth={STROKE} aria-hidden="true" />
          {t('rv.irr')}
        </p>
      )}
      {meta.length > 0 && <p className="pulse-rv__meta">{meta.join(' · ')}</p>}
    </div>
  );
}
