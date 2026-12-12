import { Component, type ReactNode } from 'react';
import { useT } from '../i18n';
import { Button } from '../ui';

interface State {
  failed: boolean;
}

/**
 * Root error boundary: an unexpected crash in any screen shows a friendly, translated screen with a reload button
 * instead of a blank page. Saved results are untouched (they live in localStorage / the in-memory store).
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <CrashScreen /> : this.props.children;
  }
}

function CrashScreen() {
  const t = useT();
  return (
    <main className="sk-crash" role="alert">
      <span className="sk-crash__icon" aria-hidden="true">
        ⚠️
      </span>
      <h1 className="sk-crash__title">{t('crash.title')}</h1>
      <p>{t('crash.text')}</p>
      <Button block onClick={() => location.reload()}>
        {t('crash.reload')}
      </Button>
      <Button
        block
        variant="secondary"
        onClick={() => {
          // a crash tied to one screen would repeat on reload: start again from the home screen
          location.hash = '#/';
          location.reload();
        }}
      >
        {t('nav.home')}
      </Button>
    </main>
  );
}
