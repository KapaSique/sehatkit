import { translate, useT } from '../../i18n';
import { getModule } from '../../modules/registry';
import { StatusBadge } from '../../ui';
import { formatMetric, metricLabel, useLang } from '../format';
import type { ReferralResult } from './codec';

/** One row per test: icon, name, status (glyph + words, never colour only), one-line finding and key numbers. */
export function ReferralRows({ results }: { results: ReferralResult[] }) {
  const t = useT();
  const lang = useLang();
  return (
    <ul className="sk-rrows" role="list">
      {results.map((r) => {
        const mod = getModule(r.testId);
        const ns = mod?.ns ?? r.testId;
        const summary = r.summary ? translate(lang, ns, r.summary, r.summaryParams) : '';
        const metrics = Object.entries(r.metrics);
        return (
          <li key={r.testId} className={`sk-rrow sk-rrow--${r.status}`}>
            <span className="sk-rrow__icon" aria-hidden="true">
              {mod?.icon ?? '•'}
            </span>
            <div className="sk-rrow__body">
              <div className="sk-rrow__top">
                <span className="sk-rrow__title">{mod ? t(`${ns}:${mod.title}`) : r.testId}</span>
                <StatusBadge status={r.status} />
              </div>
              {summary && summary !== r.summary && <p className="sk-rrow__summary" dir="auto">{summary}</p>}
              {metrics.length > 0 && (
                <p className="sk-rrow__metrics">
                  {metrics.map(([k, v], i) => (
                    <span key={k}>
                      {i > 0 && <span aria-hidden="true"> · </span>}
                      <span className="sk-rrow__mk">{metricLabel(lang, ns, k)}</span> <b>{formatMetric(v, lang)}</b>
                    </span>
                  ))}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
