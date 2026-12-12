import type { ModuleProps, ScreeningModule, TestId } from '../core/types';
import { Button, Screen } from '../ui';

/** Temporary placeholder so the app builds before a module is implemented. */
export function makeStub(id: TestId, icon: string, title: string): ScreeningModule {
  function Stub({ onComplete, onExit }: ModuleProps) {
    return (
      <Screen title={title} onBack={onExit}>
        <p>Coming soon.</p>
        <Button
          onClick={() =>
            onComplete({ testId: id, status: 'inconclusive', completedAt: Date.now(), summary: 'title', metrics: {} })
          }
        >
          Finish
        </Button>
      </Screen>
    );
  }
  return {
    id,
    ns: id,
    icon,
    title: 'title',
    blurb: 'blurb',
    minutes: 2,
    needs: [],
    strings: { en: { title, blurb: 'Coming soon' } },
    Component: Stub,
  };
}
