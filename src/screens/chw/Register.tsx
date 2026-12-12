import { useMemo, useState } from 'react';
import { navigate } from '../../core/router';
import { useSettings } from '../../core/settings';
import { deleteScreening, openScreening, useRegister } from '../../core/store';
import type { Screening, Status, TestId } from '../../core/types';
import { useT } from '../../i18n';
import { MODULES } from '../../modules/registry';
import { Button, Screen, StatusBadge } from '../../ui';
import { startNextPerson } from '../actions';
import { ConfirmSheet, Icon } from '../parts';
import { formatDate, personParts, STATUS_GLYPH, useLang } from '../format';
import { toast } from '../toast';
import { screeningWorst } from '../triage';
import { registerToCsv, UTF8_BOM } from './csv';
import { computeStats, filterScreenings, placeKey, STATUSES, type StatusCounts } from './stats';

const TEST_IDS: TestId[] = MODULES.map((m) => m.id);

/** Community health worker register: everyone screened on this phone, with simple stats and CSV export. */
export function Register() {
  const t = useT();
  const lang = useLang();
  const { settings } = useSettings();
  const register = useRegister();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [place, setPlace] = useState<string | undefined>(undefined);
  const [toDelete, setToDelete] = useState<Screening | null>(null);

  const stats = useMemo(() => computeStats(register, TEST_IDS), [register]);
  const list = useMemo(() => filterScreenings(register, { query, status, place }), [register, query, status, place]);

  const exportCsv = () => {
    const csv = registerToCsv(register, TEST_IDS);
    const blob = new Blob([UTF8_BOM, csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sehatkit-register-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t('chw.exported'));
  };

  const lastPlace = register[0]?.person.place;

  return (
    <Screen
      title={t('chw.title')}
      back="/"
      footer={
        <div className="sk-btnrow">
          <Button icon={<Icon name="plus" />} onClick={() => startNextPerson(lastPlace)}>
            {t('home.chw.next')}
          </Button>
          <Button variant="secondary" icon={<Icon name="download" />} disabled={!register.length} onClick={exportCsv}>
            {t('chw.export')}
          </Button>
        </div>
      }
    >
      {!settings.chw && <p className="sk-muted">{t('chw.offHint')}</p>}

      <div className="sk-stats">
        <div className="sk-stat">
          <span className="sk-stat__num">{stats.people}</span>
          <span className="sk-stat__label">{t('chw.people')}</span>
        </div>
        <div className={`sk-stat ${stats.needReferral ? 'sk-stat--refer' : ''}`}>
          <span className="sk-stat__num">
            {stats.referralPct}
            <small>%</small>
          </span>
          <span className="sk-stat__label">{t('chw.referral', { n: stats.needReferral })}</span>
        </div>
      </div>

      {register.length === 0 ? (
        <div className="sk-empty">
          <span className="sk-empty__icon" aria-hidden="true">🗂️</span>
          <p className="sk-empty__title">{t('chw.empty')}</p>
          <p className="sk-muted">{t('chw.emptyHint')}</p>
        </div>
      ) : (
        <>
          <section aria-labelledby="chw-bytest" className="sk-card">
            <h2 id="chw-bytest" className="sk-h2">
              {t('chw.byTest')}
            </h2>
            <StatusChart perTest={stats.perTest} />
          </section>

          {stats.perPlace.length > 1 || stats.perPlace[0]?.place ? (
            <section aria-labelledby="chw-byplace" className="sk-card">
              <h2 id="chw-byplace" className="sk-h2">
                {t('chw.byPlace')}
              </h2>
              <ul className="sk-places" role="list">
                {stats.perPlace.map((p) => (
                  <li key={placeKey(p.place)} className="sk-places__row">
                    <span className="sk-places__name">{p.place || t('chw.noPlace')}</span>
                    <span className="sk-places__n">{t('chw.count', { n: p.people })}</span>
                    <span className={`sk-places__ref ${p.needReferral ? 'is-on' : ''}`}>
                      {p.needReferral > 0 && <span aria-hidden="true">! </span>}
                      {t('chw.placeRef', { n: p.needReferral })}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="chw-list" className="sk-stack">
            <h2 id="chw-list" className="sk-h2">
              {t('chw.list')}
            </h2>
            <div className="sk-filters">
              <label className="sk-search">
                <Icon name="search" size={20} />
                <span className="sr-only">{t('chw.search')}</span>
                <input
                  type="search"
                  className="sk-search__input"
                  placeholder={t('chw.search')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="sk-filters__row">
                <label className="sk-select">
                  <span className="sk-select__label">{t('chw.filterStatus')}</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value as Status | 'all')}>
                    <option value="all">{t('chw.all')}</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_GLYPH[s]} {t(`status.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>
                {stats.perPlace.length > 1 && (
                  <label className="sk-select">
                    <span className="sk-select__label">{t('chw.filterPlace')}</span>
                    <select value={place ?? '*'} onChange={(e) => setPlace(e.target.value === '*' ? undefined : e.target.value)}>
                      <option value="*">{t('chw.allPlaces')}</option>
                      {stats.perPlace.map((p) => (
                        <option key={placeKey(p.place)} value={placeKey(p.place)}>
                          {p.place || t('chw.noPlace')}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

            <p className="sk-muted" role="status" aria-live="polite">
              {t('chw.showing', { n: list.length, total: register.length })}
            </p>

            {list.length === 0 ? (
              <p className="sk-empty__title">{t('chw.noMatch')}</p>
            ) : (
              <ul className="sk-people" role="list">
                {list.map((s) => {
                  const worst = screeningWorst(s);
                  const parts = personParts({ ...s.person, name: undefined }, t);
                  return (
                    <li key={s.id} className="sk-pcard">
                      <button
                        type="button"
                        className="sk-pcard__main"
                        onClick={() => {
                          openScreening(s.id);
                          navigate('/results');
                        }}
                      >
                        <span className="sk-pcard__top">
                          <span className="sk-pcard__name">{s.person.name || t('chw.unnamed')}</span>
                          {worst && <StatusBadge status={worst} />}
                        </span>
                        {parts.length > 0 && <span className="sk-pcard__meta">{parts.join(' · ')}</span>}
                        <span className="sk-pcard__meta">
                          {formatDate(s.updatedAt, lang)} · {t('chw.tests', { n: Object.keys(s.results).length })}
                        </span>
                        <span className="sk-pcard__icons" aria-hidden="true">
                          {MODULES.filter((m) => s.results[m.id]).map((m) => (
                            <span key={m.id} className={`sk-pcard__dot sk-pcard__dot--${s.results[m.id]!.status}`}>
                              {m.icon}
                            </span>
                          ))}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="sk-pcard__del"
                        aria-label={`${t('chw.delete')}: ${s.person.name || t('chw.unnamed')}`}
                        onClick={() => setToDelete(s)}
                      >
                        <Icon name="trash" size={20} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <ConfirmSheet
        open={!!toDelete}
        title={t('chw.deleteTitle')}
        text={t('chw.deleteText')}
        confirmLabel={t('chw.delete')}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteScreening(toDelete.id);
          setToDelete(null);
          toast(t('chw.deleted'));
        }}
      />
    </Screen>
  );
}

/**
 * Stacked bars: for each test, how many people got each status. Segments carry glyphs, and the exact numbers are in
 * a table right below (so nothing depends on colour, and screen readers get the data as a table).
 */
function StatusChart({ perTest }: { perTest: Record<TestId, StatusCounts> }) {
  const t = useT();
  const rows = MODULES.map((m) => {
    const c = perTest[m.id];
    const total = STATUSES.reduce((a, s) => a + c[s], 0);
    return { m, c, total };
  });
  const W = 100;
  return (
    <div className="sk-chart">
      <div className="sk-chart__legend" aria-hidden="true">
        {STATUSES.map((s) => (
          <span key={s} className="sk-chart__key">
            <span className={`sk-chart__swatch sk-fill--${s}`}>{STATUS_GLYPH[s]}</span>
            {t(`status.${s}`)}
          </span>
        ))}
      </div>
      <div aria-hidden="true">
        {rows.map(({ m, c, total }) => {
          let x = 0;
          return (
            <div key={m.id} className="sk-chart__row">
              <span className="sk-chart__label">
                <span>{m.icon}</span> {t(`${m.ns}:${m.title}`)}
              </span>
              <svg className="sk-chart__bar" viewBox={`0 0 ${W} 10`} preserveAspectRatio="none">
                <rect x="0" y="0" width={W} height="10" rx="2" className="sk-chart__track" />
                {total > 0 &&
                  STATUSES.map((s) => {
                    const w = (c[s] / total) * W;
                    const seg = w > 0 ? <rect key={s} x={x} y="0" width={w} height="10" className={`sk-fill--${s}`} /> : null;
                    x += w;
                    return seg;
                  })}
              </svg>
              <span className="sk-chart__n">{total}</span>
            </div>
          );
        })}
      </div>
      <details className="sk-chart__details">
        <summary>{t('chw.showNumbers')}</summary>
        <div className="sk-tablewrap">
          <table className="sk-table">
            <caption className="sr-only">{t('chw.byTest')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('chw.test')}</th>
                {STATUSES.map((s) => (
                  <th key={s} scope="col">
                    <span aria-hidden="true">{STATUS_GLYPH[s]} </span>
                    {t(`status.${s}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, c }) => (
                <tr key={m.id}>
                  <th scope="row">{t(`${m.ns}:${m.title}`)}</th>
                  {STATUSES.map((s) => (
                    <td key={s}>{c[s]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
