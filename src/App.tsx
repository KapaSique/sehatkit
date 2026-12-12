import { useEffect, useRef, useState } from 'react';
import { navigate, useRoute } from './core/router';
import { LANGS, useSettings } from './core/settings';
import { getCurrent } from './core/store';
import { useT } from './i18n';
import { About } from './screens/About';
import { Calibrate } from './screens/Calibrate';
import { Home } from './screens/Home';
import { Onboarding } from './screens/Onboarding';
import { Profile } from './screens/Profile';
import { Results } from './screens/Results';
import { Settings } from './screens/Settings';
import { TestRunner } from './screens/TestRunner';
import { NotFound } from './screens/NotFound';
import { ReferralCard } from './screens/referral/ReferralCard';
import { ReferralViewer } from './screens/referral/ReferralViewer';
import { Register } from './screens/chw/Register';
import { Icon, LanguageList, LogoMark, Sheet, Toaster } from './screens/parts';
import { usePwa } from './screens/pwa';

/** Routes that work without onboarding (e.g. a health worker opening a scanned referral on a fresh phone). */
const OPEN_ROUTES = new Set(['r', 'about', 'onboarding']);

export default function App() {
  const route = useRoute();
  const [page = '', arg] = route;
  const { settings } = useSettings();
  const t = useT();

  // Make sure a "current screening" exists before any screen needs it (done in an effect, never during render).
  useEffect(() => {
    getCurrent();
  }, []);

  const gated = !settings.onboarded && !OPEN_ROUTES.has(page);
  const key = gated ? 'onboarding' : route.join('/');
  useRouteFocus(key);

  let view;
  if (gated || page === 'onboarding') view = <Onboarding />;
  else
    switch (page) {
      case '':
        view = <Home />;
        break;
      case 'profile':
        view = <Profile />;
        break;
      case 'test':
        view = <TestRunner testId={arg} />;
        break;
      case 'results':
        view = <Results />;
        break;
      case 'card':
        view = <ReferralCard />;
        break;
      case 'r':
        view = <ReferralViewer payload={arg} />;
        break;
      case 'chw':
        view = <Register />;
        break;
      case 'settings':
        view = <Settings />;
        break;
      case 'calibrate':
        view = <Calibrate />;
        break;
      case 'about':
        view = <About />;
        break;
      default:
        view = <NotFound />;
    }

  const bare = page === 'onboarding' || gated;
  return (
    <>
      <a href="#main" className="sk-skip" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
        {t('skip.main')}
      </a>
      {!bare && <Header />}
      <main id="main" tabIndex={-1} className={`sk-main ${bare ? 'sk-main--bare' : ''}`} key={key}>
        {view}
      </main>
      <footer className="sk-foot">
        <p>
          <span aria-hidden="true">ⓘ </span>
          {t('disclaimer')}
        </p>
      </footer>
      <Toaster />
    </>
  );
}

/**
 * Focus management for screen readers and keyboard users: after each route change move focus to the page's <h1>
 * (or <main>) and update the document title. Skipped on first load so the page does not jump.
 */
function useRouteFocus(key: string) {
  const first = useRef(true);
  useEffect(() => {
    // new page starts at the top (also when the hash is changed by a link or the browser's back button)
    if (!first.current) window.scrollTo(0, 0);
    const raf = requestAnimationFrame(() => {
      const main = document.getElementById('main');
      const h1 = main?.querySelector('h1');
      const name = h1?.textContent?.trim();
      document.title = name && key !== '' ? `${name} · SehatKit` : 'SehatKit';
      if (first.current) {
        first.current = false;
        return;
      }
      const target = (h1 as HTMLElement | null) ?? main;
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [key]);
}

function Header() {
  const t = useT();
  const { settings, update } = useSettings();
  const pwa = usePwa();
  const [langOpen, setLangOpen] = useState(false);
  const current = LANGS.find((l) => l.code === settings.lang) ?? LANGS[0];

  return (
    <header className="sk-header">
      <div className="sk-header__in">
        <a
          href="#/"
          className="sk-brand"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
        >
          <LogoMark size={38} />
          <span className="sk-brand__text">
            <span className="sk-brand__name">
              Sehat<span className="sk-brand__kit">Kit</span>
            </span>
            {(pwa.offlineReady || !pwa.online) && (
              <span className="sk-brand__offline">
                <Icon name="offline" size={14} />
                {pwa.online ? t('offline.ready') : t('offline.now')}
              </span>
            )}
          </span>
        </a>
        <div className="sk-header__actions">
          <button
            type="button"
            className="sk-pillbtn"
            aria-haspopup="dialog"
            aria-label={`${t('lang.change')}: ${current.native}`}
            onClick={() => setLangOpen(true)}
          >
            <Icon name="globe" size={20} />
            <span lang={current.code}>{current.native}</span>
          </button>
          <button type="button" className="sk-iconbtn" aria-label={t('settings.title')} onClick={() => navigate('/settings')}>
            <Icon name="gear" size={22} />
          </button>
        </div>
      </div>
      <Sheet open={langOpen} onClose={() => setLangOpen(false)} title={t('lang.title')}>
        <LanguageList
          value={settings.lang}
          onPick={(lang) => {
            update({ lang });
            setLangOpen(false);
          }}
        />
      </Sheet>
    </header>
  );
}
