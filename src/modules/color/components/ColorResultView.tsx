import { Check, X } from 'lucide-react';
import type { TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import '../color.css';

/** Row of plate markers: check = seen, cross = missed (shape + colour, never colour alone). */
function Marks({ total, missed }: { total: number; missed: number }) {
  return (
    <span className="color-marks" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const ok = i < total - missed;
        const Glyph = ok ? Check : X;
        return (
          <span key={i} className={`color-mark ${ok ? 'color-mark--ok' : 'color-mark--miss'}`}>
            <Glyph size={14} strokeWidth={2.5} />
          </span>
        );
      })}
    </span>
  );
}

/**
 * Plate-by-type summary used on the module's result screen and in the results list.
 * A missing value (e.g. dropped from a size-limited QR referral) hides its row instead of claiming "0 missed".
 */
export function ColorSummary({ e, tr, trTotal, ty }: { e?: number; tr?: number; trTotal?: number; ty?: string }) {
  const t = useT('color');
  const total = tr !== undefined && trTotal && trTotal >= tr ? trTotal : undefined;
  return (
    <div className="color-rv">
      {e !== undefined && (
        <div className="color-rv__row">
          <span className="color-rv__label">{t('rv.rg', { n: e, total: 6 })}</span>
          <Marks total={6} missed={e} />
        </div>
      )}
      {tr !== undefined && (
        <div className="color-rv__row">
          <span className="color-rv__label">
            {total ? t('rv.by', { n: tr, total }) : t('rv.byMissed', { n: tr })}
          </span>
          {total ? <Marks total={total} missed={tr} /> : null}
        </div>
      )}
      {(ty === 'p' || ty === 'd' || ty === 't') && <p className="color-rv__type">{t(`rv.type.${ty}`)}</p>}
    </div>
  );
}

const num = (v: number | string | undefined): number | undefined => {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export function ColorResultView({ result }: { result: TestResult }) {
  const t = useT('color');
  if (result.status === 'inconclusive') return <p className="color-rv__type">{t('rv.notDone')}</p>;
  return (
    <ColorSummary
      e={num(result.metrics.e)}
      tr={num(result.metrics.t)}
      ty={result.metrics.ty === undefined ? undefined : String(result.metrics.ty)}
    />
  );
}
