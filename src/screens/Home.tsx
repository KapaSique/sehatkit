import type { CSSProperties } from 'react';
import { navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { useCurrent, useRegister } from '../core/store';
import { startNextPerson } from './actions';
import type { Need, ScreeningModule, TestResult } from '../core/types';
import { useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Button, Progress, StatusBadge } from '../ui';
import { Icon } from './parts';
import { personParts } from './format';
import { promptInstall, usePwa } from './pwa';

const NEED_ICON: Record<Need, string> = {
  headphones: '🎧',
  camera: '📷',
  card: '💳',
  quiet: '🤫',
  helper: '🧑‍🤝‍🧑',
  light: '💡',
};

export function Home() {
  const t = useT();
  const { settings } = useSettings();
  const current = useCurrent();
  const register = useRegister();
  const pwa = usePwa();
  const person = current?.person;
  const results = current?.results ?? {};
  const done = MODULES.filter((m) => results[m.id]).length;
  const parts = person ? personParts(person, t) : [];

  return (
    <div className="sk-home">
      <section className="sk-hero" aria-labelledby="home-title">
        <HeroArt />
        <p className="sk-hero__kicker">{person?.name ? t('home.helloName', { name: person.name }) : t('home.hello')}</p>
        <h1 id="home-title" className="sk-hero__title">
          {t('tagline')}
        </h1>
        <p className="sk-hero__sub">{t('home.sub', { n: MODULES.length })}</p>
      </section>

      {settings.chw && (
        <section className="sk-chwbar" aria-label={t('settings.chw')}>
          <span className="sk-chwbar__tag">
            <span aria-hidden="true">🩺</span> {t('settings.chw')}
          </span>
          <div className="sk-chwbar__actions">
            <Button variant="secondary" size="md" icon={<Icon name="users" size={20} />} onClick={() => navigate('/chw')}>
              {t('home.chw.register', { n: register.length })}
            </Button>
            <Button size="md" icon={<Icon name="plus" size={20} />} onClick={() => startNextPerson(person?.place)}>
              {t('home.chw.next')}
            </Button>
          </div>
        </section>
      )}

      <button type="button" className="sk-person" onClick={() => navigate('/profile')}>
        <span className="sk-person__avatar" aria-hidden="true">
          <Icon name="user" size={24} />
        </span>
        <span className="sk-person__text">
          <span className="sk-person__label">{t('home.person.label')}</span>
          <span className="sk-person__value">{parts.length ? parts.join(' · ') : t('home.person.add')}</span>
        </span>
        <span className="sk-person__edit">
          <Icon name={parts.length ? 'pen' : 'plus'} size={18} />
          <span className="sr-only">{parts.length ? t('home.person.edit') : ''}</span>
        </span>
      </button>

      <section aria-labelledby="tests-title" className="sk-tests">
        <div className="sk-tests__head">
          <h2 id="tests-title" className="sk-h2">
            {t('home.tests')}
          </h2>
          <span className="sk-tests__count">{t('home.progress', { done, total: MODULES.length })}</span>
        </div>
        <Progress value={done} max={MODULES.length} label={t('home.progress', { done, total: MODULES.length })} />
        <ul className="sk-tiles" role="list">
          {MODULES.map((m, i) => (
            <li key={m.id} style={{ '--i': i } as CSSProperties}>
              <TestTile mod={m} result={results[m.id]} />
            </li>
          ))}
        </ul>
      </section>

      {done > 0 && (
        <div className="sk-sticky">
          <Button block onClick={() => navigate('/results')} icon={<span>📋</span>}>
            {t('home.seeResults')}
          </Button>
        </div>
      )}

      {pwa.canInstall && (
        <section className="sk-install">
          <div>
            <p className="sk-install__title">{t('install.title')}</p>
            <p className="sk-muted">{t('install.hint')}</p>
          </div>
          <Button variant="secondary" size="md" icon={<Icon name="install" size={20} />} onClick={() => void promptInstall()}>
            {t('install.button')}
          </Button>
        </section>
      )}

      <nav className="sk-links" aria-label={t('nav.more')}>
        <a href="#/about" className="sk-link">
          <Icon name="info" />
          <span>{t('nav.about')}</span>
          <Icon name="chevron" size={18} />
        </a>
        {!settings.chw && register.length > 1 && (
          <a href="#/chw" className="sk-link">
            <Icon name="users" />
            <span>{t('chw.title')}</span>
            <Icon name="chevron" size={18} />
          </a>
        )}
      </nav>
    </div>
  );
}

function TestTile({ mod, result }: { mod: ScreeningModule; result?: TestResult }) {
  const t = useT(mod.ns);
  return (
    <button
      type="button"
      className={`sk-tile ${result ? 'is-done' : ''}`}
      onClick={() => navigate(`/test/${mod.id}`)}
    >
      <span className="sk-tile__icon" aria-hidden="true">
        {mod.icon}
      </span>
      <span className="sk-tile__body">
        <span className="sk-tile__top">
          <span className="sk-tile__title">{t(mod.title)}</span>
          {result && <StatusBadge status={result.status} />}
        </span>
        <span className="sk-tile__blurb">{t(mod.blurb)}</span>
        <span className="sk-tile__meta">
          <span className="sk-chip sk-chip--time">
            <span aria-hidden="true">⏱</span> {t('common:minutes', { n: mod.minutes })}
          </span>
          {mod.needs.map((n) => (
            <span key={n} className="sk-chip">
              <span aria-hidden="true">{NEED_ICON[n]}</span> {t(`common:need.${n}`)}
            </span>
          ))}
        </span>
      </span>
      <span className="sk-tile__go">
        <Icon name="chevron" size={20} />
      </span>
    </button>
  );
}

/** Decorative rings behind the hero text and a heartbeat line along its bottom edge. */
function HeroArt() {
  return (
    <>
      <svg className="sk-hero__art" viewBox="0 0 320 160" preserveAspectRatio="xMaxYMin slice" aria-hidden="true" focusable="false">
        <circle cx="300" cy="20" r="60" />
        <circle cx="300" cy="20" r="100" />
        <circle cx="300" cy="20" r="140" />
      </svg>
      <svg className="sk-hero__ecg" viewBox="0 0 320 40" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false">
        <path d="M0 26h110l9-12 11 22 13-32 12 22 8-6h157" className="sk-hero__pulse" />
      </svg>
    </>
  );
}
