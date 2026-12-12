import { useCallback } from 'react';
import { navigate } from '../core/router';
import { getCurrent, saveResult } from '../core/store';
import type { TestResult } from '../core/types';
import { getModule } from '../modules/registry';
import { useT } from '../i18n';
import { Button, Screen } from '../ui';

/** Hosts one screening module; saves its result and returns to the results screen. */
export function TestRunner({ testId }: { testId?: string }) {
  const mod = getModule(testId);
  const t = useT();
  const person = getCurrent().person;

  const onComplete = useCallback((r: TestResult) => {
    saveResult(r);
    navigate(`/results?just=${r.testId}`);
  }, []);
  const onExit = useCallback(() => navigate('/'), []);

  if (!mod) {
    return (
      <Screen title="404" back="/">
        <Button onClick={() => navigate('/')}>{t('back')}</Button>
      </Screen>
    );
  }
  const C = mod.Component;
  return <C key={mod.id} person={person} onComplete={onComplete} onExit={onExit} />;
}
