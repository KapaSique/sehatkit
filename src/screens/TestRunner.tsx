import { useCallback, useEffect } from 'react';
import { navigate } from '../core/router';
import { getCurrent, saveResult, useCurrent } from '../core/store';
import type { TestResult } from '../core/types';
import { getModule } from '../modules/registry';
import { NotFound } from './NotFound';

/** Hosts one screening module; saves its result and opens the results screen with that test highlighted. */
export function TestRunner({ testId }: { testId?: string }) {
  const mod = getModule(testId);
  const current = useCurrent();

  // First ever visit straight to a test link: create the screening outside of render.
  useEffect(() => {
    if (!current) getCurrent();
  }, [current]);

  const onComplete = useCallback((r: TestResult) => {
    saveResult(r);
    navigate(`/results?just=${r.testId}`);
  }, []);
  const onExit = useCallback(() => navigate('/'), []);

  if (!mod) return <NotFound />;
  if (!current) return null;
  const C = mod.Component;
  return <C key={mod.id} person={current.person} onComplete={onComplete} onExit={onExit} />;
}
