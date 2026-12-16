import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { EXAMPLE, navigate, useRoute } from './core/router';
import { LANGS, useSettings } from './core/settings';
import { onStorageError } from './core/safeStorage';
import { getCurrent } from './core/store';
import { useT } from './i18n';
import { Home } from './screens/Home';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { CloudCheck, Globe, Settings as SettingsIcon } from 'lucide-react';
import { LogoMark } from './screens/LogoMark';
import { Toaster } from './screens/Toaster';
import { STROKE } from './ui/icons';
import { canReloadOn, usePwa } from './screens/pwa';
import { toast } from './screens/toast';

/* Every screen but Home loads on demand (precached by the service worker, so still offline). */
const About = lazy(() => import('./screens/About').then((m) => ({ default: m.About })));
const Calibrate = lazy(() => import('./screens/Calibrate').then((m) => ({ default: m.Calibrate })));
const Onboarding = lazy(() => import('./screens/Onboarding').then((m) => ({ default: m.Onboarding })));
const Profile = lazy(() => import('./screens/Profile').then((m) => ({ default: m.Profile })));
const Results = lazy(() => import('./screens/Results').then((m) => ({ default: m.Results })));
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })));
const TestRunner = lazy(() => import('./screens/TestRunner').then((m) => ({ default: m.TestRunner })));
const NotFound = lazy(() => import('./screens/NotFound').then((m) => ({ default: m.NotFound })));
const ReferralCard = lazy(() => import('./screens/referral/ReferralCard').then((m) => ({ default: m.ReferralCard })));
const ReferralViewer = lazy(() => import('./screens/referral/ReferralViewer').then((m) => ({ default: m.ReferralViewer })));
const LanguageSheet = lazy(() => import('./screens/LanguageSheet').then((m) => ({ default: m.LanguageSheet })));
const Register = lazy(() => import('./screens/chw/Register').then((m) => ({ default: m.Register })));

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
        toast(t('storage.failed'), { ms: 7000, failed: true });
      }),
    [t],
  );

  // Make sure a "current screening" exists before any screen needs it (done in an effect, never during render).
  useEffect(() => {
    getCurrent();
  }, []);

  // A new version is ready: switch to it as soon as the open screen can be reloaded without losing anything.
  const { applyUpdate, updateDelay } = usePwa();
  const canReload = canReloadOn(page, settings.onboarded);
  useEffect(() => {
    if (!canReload || !applyUpdate) return;
    const id = setTimeout(applyUpdate, updateDelay);
    return () => clearTimeout(id);
  }, [applyUpdate, updateDelay, canReload]);

  const gated = !settings.onboarded && !OPEN_ROUTES.has(page) && !(page === 'card' && arg === EXAMPLE);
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
        view = <ReferralCard example={arg === EXAMPLE} />;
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
      <main id="main" tabIndex={-1} className={`sk-main ${bare ? 'sk-main--bare' : ''} ${(page === '' || page === 'chw') && !gated ? 'sk-main--wide' : ''}`} key={key}>
        <Suspense fallback={null}>{view}</Suspense>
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
    let raf = 0;
    // Screens load lazily: wait up to ~0.5 s (30 frames) for the page heading before falling back to <main>.
    const settle = (tries: number) => {
      const main = document.getElementById('main');
      const h1 = main?.querySelector('h1');
      if (!h1 && tries < 30) {
        raf = requestAnimationFrame(() => settle(tries + 1));
        return;
      }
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
    };
    raf = requestAnimationFrame(() => settle(0));
    return () => cancelAnimationFrame(raf);
  }, [key]);
}

function Header() {
  const t = useT();
  const { settings } = useSettings();
  const pwa = usePwa();
  const [langOpen, setLangOpen] = useState(false);
  // Mount the sheet on first open and keep it, so its closing animation can run.
  const [langUsed, setLangUsed] = useState(false);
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
            // the name holds both visible forms ("English" on wide screens, "EN" on phones), so voice control finds it
            label={`${t('lang.change')}: ${current.native}, ${current.short}`}
            variant="secondary"
            size="md"
            aria-haspopup="dialog"
            icon={<Globe size={18} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={() => {
              setLangUsed(true);
              setLangOpen(true);
            }}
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
      {langUsed && (
        <Suspense fallback={null}>
          <LanguageSheet open={langOpen} onClose={() => setLangOpen(false)} />
        </Suspense>
      )}
    </header>
  );
}
