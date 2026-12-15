import { Component, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { House, RotateCw, TriangleAlert } from 'lucide-react';
import { useT } from '../i18n';
import { STROKE } from '../ui/icons';
import { reloadApp } from './pwa';
import './shell.css';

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

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

function CrashScreen() {
  const t = useT();
  return (
    <main className="sk-crash2" role="alert">
      <div className="sk-lost">
        <span className="sk-lost__mark sk-lost__mark--error" aria-hidden="true">
          <TriangleAlert size={40} strokeWidth={STROKE} />
        </span>
        <Heading level={1} textWrap="balance">
          {t('crash.title')}
        </Heading>
        <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block" className="sk-lost__text" as="p">
          {t('crash.text')}
        </Text>
        <div className="sk-lost__actions">
          <Button label={t('crash.reload')} variant="primary" size="lg" width="100%" icon={<RotateCw {...glyph} />} onClick={reloadApp} />
          <Button
            label={t('nav.home')}
            variant="secondary"
            size="lg"
            width="100%"
            icon={<House {...glyph} />}
            onClick={() => {
              // a crash tied to one screen would repeat on reload: start again from the home screen
              location.hash = '#/';
              reloadApp();
            }}
          />
        </div>
      </div>
    </main>
  );
}
