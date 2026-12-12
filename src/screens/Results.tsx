import { useEffect, useState } from 'react';
import { getQuery, navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { useCurrent } from '../core/store';
import type { ScreeningModule, Status, TestResult } from '../core/types';
import { translate, useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Button, Screen, StatusBadge } from '../ui';
import { startNextPerson } from './actions';
import { Icon } from './parts';
import { formatDate, formatMetric, metricLabel, personParts, STATUS_GLYPH } from './format';
import { worstStatus } from './triage';

/** Results of the current screening: overall next step first, then one card per test. */
export function Results() {
  const t = useT();
  const { settings } = useSettings();
  const current = useCurrent();
  const just = getQuery().get('just');
  const [announce, setAnnounce] = useState('');

  const done = MODULES.flatMap((m) => {
    const r = current?.results[m.id];
    return r ? [{ mod: m, r }] : [];
  });
  const todo = MODULES.filter((m) => !current?.results[m.id]);
  const worst = worstStatus(done.map((d) => d.r.status));
  const attention = done.filter((d) => d.r.status !== 'pass');

  // Announce the result that was just saved (after mount, so screen readers pick up the change).
  const justDone = done.find((d) => d.mod.id === just);
  const justText = justDone ? t('results.saved', { test: t(`${justDone.mod.ns}:${justDone.mod.title}`), status: t(`status.${justDone.r.status}`) }) : '';
  useEffect(() => {
    if (!justText) return;
    const id = setTimeout(() => {
      setAnnounce(justText);
      document.getElementById(`result-${just}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 450);
    return () => clearTimeout(id);
  }, [justText, just]);

  const parts = current ? personParts(current.person, t) : [];

  return (
    <Screen
      title={t('results.title')}
      back="/"
      footer={
        done.length > 0 && (
          <>
            <Button block icon={<span>🪪</span>} onClick={() => navigate('/card')}>
              {t('results.card')}
            </Button>
            {settings.chw ? (
              <Button variant="secondary" block icon={<Icon name="plus" />} onClick={() => startNextPerson(current?.person.place)}>
                {t('home.chw.next')}
              </Button>
            ) : (
              todo.length > 0 && (
                <Button variant="secondary" block onClick={() => navigate('/')}>
                  {t('results.more')}
                </Button>
              )
            )}
          </>
        )
      }
    >
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      {parts.length > 0 && (
        <p className="sk-personline">
          <Icon name="user" size={18} /> {parts.join(' · ')}
        </p>
      )}

      {worst ? (
        <OverallBanner status={worst} attention={attention.map((a) => ({ icon: a.mod.icon, title: t(`${a.mod.ns}:${a.mod.title}`), status: a.r.status }))} />
      ) : (
        <div className="sk-empty">
          <span className="sk-empty__icon" aria-hidden="true">📋</span>
          <p className="sk-empty__title">{t('results.empty')}</p>
          <p className="sk-muted">{t('results.emptyHint')}</p>
        </div>
      )}

      {done.length > 0 && (
        <section aria-labelledby="res-done" className="sk-stack">
          <h2 id="res-done" className="sk-h2">
            {t('results.each')}
          </h2>
          {done.map(({ mod, r }) => (
            <ResultCard key={mod.id} mod={mod} r={r} highlight={mod.id === just} />
          ))}
        </section>
      )}

      {todo.length > 0 && (
        <section aria-labelledby="res-todo" className="sk-stack">
          <h2 id="res-todo" className="sk-h2">
            {t('results.notDone')}
          </h2>
          <ul className="sk-todo" role="list">
            {todo.map((m) => (
              <li key={m.id} className="sk-todo__item">
                <span className="sk-todo__icon" aria-hidden="true">{m.icon}</span>
                <span className="sk-todo__title">{t(`${m.ns}:${m.title}`)}</span>
                <Button variant="secondary" size="md" onClick={() => navigate(`/test/${m.id}`)}>
                  {t('start')}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}

export function OverallBanner({
  status,
  attention,
  headingLevel = 2,
}: {
  status: Status;
  attention: { icon: string; title: string; status: Status }[];
  headingLevel?: 2 | 3;
}) {
  const t = useT();
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className={`sk-overall sk-overall--${status}`}>
      <div className="sk-overall__head">
        <span className="sk-overall__glyph" aria-hidden="true">
          {STATUS_GLYPH[status]}
        </span>
        <div>
          <p className="sk-overall__kicker">{t('results.overall')}</p>
          <H className="sk-overall__title">{t(`overall.${status}.title`)}</H>
        </div>
      </div>
      <p className="sk-overall__next">{t(`overall.${status}.next`)}</p>
      {attention.length > 0 && (
        <ul className="sk-overall__list" aria-label={t('results.attention')}>
          {attention.map((a) => (
            <li key={a.title}>
              <span aria-hidden="true">{a.icon}</span> <span>{a.title}</span> <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ResultCard({ mod, r, highlight }: { mod: ScreeningModule; r: TestResult; highlight: boolean }) {
  const t = useT(mod.ns);
  const lang = useSettings().settings.lang;
  const View = mod.ResultView;
  const metrics = Object.entries(r.metrics);
  return (
    <article id={`result-${mod.id}`} className={`sk-result sk-result--${r.status} ${highlight ? 'is-new' : ''}`} aria-labelledby={`rt-${mod.id}`}>
      <header className="sk-result__head">
        <span className="sk-result__icon" aria-hidden="true">
          {mod.icon}
        </span>
        <div className="sk-result__titles">
          <h3 id={`rt-${mod.id}`} className="sk-result__title">
            {t(mod.title)}
          </h3>
          <span className="sk-result__date">{formatDate(r.completedAt, lang)}</span>
        </div>
        <StatusBadge status={r.status} />
      </header>
      <p className="sk-result__summary" dir="auto">{translate(lang, mod.ns, r.summary, r.summaryParams)}</p>
      {View && (
        <div className="sk-result__view">
          <View result={r} />
        </div>
      )}
      {r.advice && r.advice.length > 0 && (
        <div className="sk-result__advice">
          <p className="sk-result__advicetitle">{t('common:results.advice')}</p>
          <ul>
            {r.advice.map((a) => (
              <li key={a}>{t(a)}</li>
            ))}
          </ul>
        </div>
      )}
      {!View && metrics.length > 0 && (
        <dl className="sk-metrics">
          {metrics.map(([k, v]) => (
            <div key={k} className="sk-metrics__item">
              <dt>{metricLabel(lang, mod.ns, k)}</dt>
              <dd>{formatMetric(v, lang)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="sk-result__actions">
        <Button variant="ghost" size="md" icon={<span className="sk-flip">↻</span>} onClick={() => navigate(`/test/${mod.id}`)}>
          {t('common:results.redo')}
        </Button>
      </div>
    </article>
  );
}
