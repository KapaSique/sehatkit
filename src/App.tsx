import { useEffect, useRef, useState } from 'react';
import { navigate, useRoute } from './core/router';
import { LANGS, useSettings } from './core/settings';
import { onStorageError } from './core/safeStorage';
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
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { CloudCheck, Globe, Settings as SettingsIcon } from 'lucide-react';
import { LanguageList, LogoMark, Sheet, Toaster } from './screens/parts';
import { STROKE } from './ui/icons';
import { usePwa } from './screens/pwa';
import { toast } from './screens/toast';

/** Routes that work without onboarding (e.g. a health worker opening a scanned referral on a fresh phone). */
const OPEN_ROUTES = new Set(['r', 'about', 'onboarding']);

export default function App() {
  const route = useRoute();
  const [page = '', arg] = route;
  const { settings } = useSettings();
  const t = useT();

  // The browser refused to save (blocked storage / full): everything keeps working from memory, but tell the user
  // once, without blocking, that results will be lost when the app is closed.
  const warned = useRef(false);
  useEffect(
    () =>
      onStorageError(() => {
        if (warned.current) return;
        warned.current = true;
        toast(t('storage.failed'), 7000);
      }),
    [t],
  );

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
      <main id="main" tabIndex={-1} className={`sk-main ${bare ? 'sk-main--bare' : ''} ${page === '' && !gated ? 'sk-main--wide' : ''}`} key={key}>
        {view}
      </main>
      <footer className="sk-foot">
        <Text type="supporting" color="secondary" display="block" justify="center" textWrap="pretty">
          {t('disclaimer')}
        </Text>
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
          <LogoMark size={34} />
          <span className="sk-brand__text">
            <span className="sk-brand__name">
              Sehat<span className="sk-brand__kit">Kit</span>
            </span>
            {(pwa.offlineReady || !pwa.online) && (
              <span className="sk-brand__offline" title={pwa.online ? t('offline.ready') : t('offline.now')}>
                <CloudCheck size={13} strokeWidth={2} aria-hidden="true" />
                <span className="sk-brand__offtext">{pwa.online ? t('offline.ready') : t('offline.now')}</span>
              </span>
            )}
          </span>
        </a>
        <div className="sk-header__actions">
          <Button
            label={`${t('lang.change')}: ${current.native}`}
            variant="secondary"
            size="md"
            aria-haspopup="dialog"
            icon={<Globe size={18} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={() => setLangOpen(true)}
          >
            {/* full native name on wider screens, short one on narrow phones (CSS picks) */}
            <span lang={current.code} className="sk-pillbtn__long" aria-hidden="true">
              {current.native}
            </span>
            <span lang={current.code} className="sk-pillbtn__short" aria-hidden="true">
              {current.short}
            </span>
          </Button>
          <IconButton
            label={t('settings.title')}
            variant="secondary"
            size="md"
            icon={<SettingsIcon size={18} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={() => navigate('/settings')}
          />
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
