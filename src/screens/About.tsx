import { useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Screen } from '../ui';
import { Icon, LogoMark } from './parts';

/** How it works, the evidence behind each check, privacy and limits — in plain words. */
const SCIENCE: Record<string, string> = {
  vision: 'about.sci.vision',
  near: 'about.sci.near',
  hearing: 'about.sci.hearing',
  color: 'about.sci.color',
  breath: 'about.sci.breath',
  pulse: 'about.sci.pulse',
};

export function About() {
  const t = useT();
  return (
    <Screen title={t('about.title')} back="/">
      <div className="sk-about__hero">
        <LogoMark size={56} />
        <p>{t('about.intro')}</p>
      </div>

      <section className="sk-card sk-prose" aria-labelledby="ab-how">
        <h2 id="ab-how" className="sk-h2">
          {t('about.how.title')}
        </h2>
        <ol className="sk-howto">
          <li>
            <span aria-hidden="true">👤</span> {t('about.how.1')}
          </li>
          <li>
            <span aria-hidden="true">📱</span> {t('about.how.2')}
          </li>
          <li>
            <span aria-hidden="true">🚦</span> {t('about.how.3')}
          </li>
          <li>
            <span aria-hidden="true">🪪</span> {t('about.how.4')}
          </li>
        </ol>
      </section>

      <section className="sk-card sk-prose" aria-labelledby="ab-sci">
        <h2 id="ab-sci" className="sk-h2">
          {t('about.sci.title')}
        </h2>
        <ul className="sk-science" role="list">
          {MODULES.map((m) => (
            <li key={m.id}>
              <span className="sk-science__icon" aria-hidden="true">
                {m.icon}
              </span>
              <div>
                <h3 className="sk-science__title">{t(`${m.ns}:${m.title}`)}</h3>
                <p>{t(SCIENCE[m.id] ?? 'about.sci.generic')}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="sk-muted">{t('about.sci.triage')}</p>
      </section>

      <section className="sk-card sk-prose" aria-labelledby="ab-priv">
        <h2 id="ab-priv" className="sk-h2">
          <Icon name="lock" className="sk-inline-icon" /> {t('about.privacy.title')}
        </h2>
        <ul className="sk-ticks">
          <li>{t('about.privacy.1')}</li>
          <li>{t('about.privacy.2')}</li>
          <li>{t('about.privacy.3')}</li>
          <li>{t('about.privacy.4')}</li>
        </ul>
      </section>

      <section className="sk-card sk-card--monitor sk-prose" aria-labelledby="ab-lim">
        <h2 id="ab-lim" className="sk-h2">
          {t('about.limits.title')}
        </h2>
        <ul>
          <li>{t('about.limits.1')}</li>
          <li>{t('about.limits.2')}</li>
          <li>{t('about.limits.3')}</li>
        </ul>
      </section>

      <section className="sk-card sk-prose" aria-labelledby="ab-open">
        <h2 id="ab-open" className="sk-h2">
          {t('about.open.title')}
        </h2>
        <p>{t('about.open.text')}</p>
      </section>
    </Screen>
  );
}
