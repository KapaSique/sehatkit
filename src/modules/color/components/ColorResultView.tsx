import type { TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import '../color.css';

/** Row of plate markers: ✓ seen, ✕ missed (shape + colour, never colour alone). */
function Marks({ total, missed }: { total: number; missed: number }) {
  return (
    <span className="color-marks" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`color-mark ${i < total - missed ? 'color-mark--ok' : 'color-mark--miss'}`}>
          {i < total - missed ? '✓' : '✕'}
        </span>
      ))}
    </span>
  );
}

/** Plate-by-type summary used on the module's result screen and in the results list. */
export function ColorSummary({ e, tr, trTotal, ty }: { e: number; tr: number; trTotal?: number; ty: string }) {
  const t = useT('color');
  const total = trTotal && trTotal >= tr ? trTotal : undefined;
  return (
    <div className="color-rv">
      <div className="color-rv__row">
        <span className="color-rv__label">{t('rv.rg', { n: e, total: 6 })}</span>
        <Marks total={6} missed={e} />
      </div>
      <div className="color-rv__row">
        <span className="color-rv__label">
          {total ? t('rv.by', { n: tr, total }) : t('rv.byMissed', { n: tr })}
        </span>
        {total ? <Marks total={total} missed={tr} /> : null}
      </div>
      {ty !== 'n' && <p className="color-rv__type">{t(`rv.type.${ty}`)}</p>}
    </div>
  );
}

export function ColorResultView({ result }: { result: TestResult }) {
  const t = useT('color');
  if (result.status === 'inconclusive') return <p className="color-rv__type">{t('rv.notDone')}</p>;
  return (
    <ColorSummary
      e={Number(result.metrics.e ?? 0)}
      tr={Number(result.metrics.t ?? 0)}
      ty={String(result.metrics.ty ?? 'n')}
    />
  );
}
