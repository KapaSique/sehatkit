import { Text } from '@astryxdesign/core/Text';
import type { TestId } from '../../core/types';
import { translate, useT } from '../../i18n';
import { getModule } from '../../modules/registry';
import { StatusBadge } from '../../ui';
import { ModuleIcon } from '../../ui/ModuleIcon';
import { metricRows, useLang, type MetricRow } from '../format';
import type { ReferralResult } from './codec';
import '../results.css';

/** The check's line icon: one ink glyph on the muted paper tone (never a colour per check). */
export function CheckGlyph({ id, size = 20 }: { id: TestId; size?: number }) {
  return (
    <span className="sk-glyph" aria-hidden="true">
      <ModuleIcon id={id} size={size} />
    </span>
  );
}

/**
 * Display parts of a formatted value: "45 per minute" → 45 + "per minute"; "6/7.5 · logMAR 0.1" → 6/7.5 and a second
 * line "logMAR 0.1". Only a leading number is set large; words ("normal", "no") stay at reading size.
 */
function splitValue(value: string): { num?: string; unit?: string; sub?: string } {
  const m = /^([+\-−]?\p{Nd}[\p{Nd}.,/:]*)(?:\s+(.+))?$/u.exec(value);
  if (!m) return {};
  const rest = m[2]?.trim();
  if (rest?.startsWith('·')) return { num: m[1], sub: rest.slice(1).trim() };
  return { num: m[1], unit: rest };
}

/** Key numbers of one result: small label, then the value large with its unit muted. */
export function Figures({ rows }: { rows: MetricRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="sk-figs">
      {rows.map((m) => {
        const { num, unit, sub } = splitValue(m.value);
        return (
          <div key={m.key}>
            <dt>
              <Text type="supporting" color="secondary">
                {m.label}
              </Text>
            </dt>
            <dd dir="auto">
              {num ? (
                <>
                  <Text type="large" size="2xl" className="sk-fig__value">
                    {num}
                  </Text>
                  {unit && (
                    <Text type="supporting" color="secondary" className="sk-fig__unit">
                      {'\u00a0'}
                      {unit}
                    </Text>
                  )}
                  {sub && (
                    <Text type="supporting" color="secondary" display="block" className="sk-fig__unit">
                      {sub}
                    </Text>
                  )}
                </>
              ) : (
                <Text type="large" weight="semibold">
                  {m.value}
                </Text>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Rows of check · value · result (glyph + words, never colour only), then the one-line finding. */
export function ReferralRows({ results, inset = false }: { results: ReferralResult[]; inset?: boolean }) {
  const t = useT();
  const lang = useLang();
  return (
    <ul className={`sk-rlist ${inset ? 'sk-rlist--sheet' : ''}`} role="list">
      {results.map((r) => {
        const mod = getModule(r.testId);
        const ns = mod?.ns ?? r.testId;
        const summary = r.summary ? translate(lang, ns, r.summary, r.summaryParams) : '';
        const metrics = metricRows(lang, ns, r.metrics, mod, r.status);
        return (
          <li key={r.testId} className="sk-rrow">
            <span className="sk-rrow__icon">
              <CheckGlyph id={r.testId} />
            </span>
            <Text type="label" weight="semibold" className="sk-rrow__name">
              {mod ? t(`${ns}:${mod.title}`) : r.testId}
            </Text>
            {metrics.length > 0 && (
              <dl className="sk-rrow__vals">
                {metrics.map((m) => (
                  <div key={m.key}>
                    <dt>
                      <Text type="supporting" color="secondary">
                        {m.label}
                      </Text>
                    </dt>
                    <dd dir="auto">
                      <Text type="supporting" weight="semibold" hasTabularNumbers className="sk-num">
                        {m.value}
                      </Text>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <span className="sk-rrow__band">
              <StatusBadge status={r.status} />
            </span>
            {summary && summary !== r.summary && (
              <Text type="supporting" color="secondary" textWrap="pretty" display="block" className="sk-rrow__note" {...({ dir: 'auto' } as object)}>
                {summary}
              </Text>
            )}
          </li>
        );
      })}
    </ul>
  );
}
