import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Ban, CircleCheck, Hourglass, Pointer, Volume1 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { stopSpeaking } from '../../../core/voice';
import { useT } from '../../../i18n';
import { Button, Screen } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { useStepFocus } from '../../../ui/useStepFocus';
import type { ToneEngine } from '../audio/engine';
import { TrialRunner } from '../audio/runner';
import { ListenPad } from '../components/ListenPad';
import { useListenInput } from '../components/useListenInput';
import { StepGlyph } from '../components/marks';
import { Say } from '../components/Say';
import { FIRST_EAR, PRACTICE_LEVEL_HL, PRACTICE_RETRY_LEVEL_HL, TIMING } from '../logic/constants';
import { uniform, type Rng } from '../logic/rng';

type State = 'idle' | 'run' | 'good' | 'miss' | 'miss2';

/** One clearly audible practice trial so the person learns "tap when you hear beeps" before it counts. */
export function Practice({
  engine,
  rng,
  onBegin,
  onBack,
}: {
  engine: ToneEngine;
  rng: Rng;
  onBegin: () => void;
  onBack: () => void;
}) {
  const t = useT('hearing');
  const [state, setState] = useState<State>('idle');
  useStepFocus(state);
  const runner = useMemo(() => new TrialRunner(engine), [engine]);
  useEffect(() => () => runner.cancel(), [runner]);

  const onPress = useCallback(() => runner.press(), [runner]);
  const { press, tapCount } = useListenInput(state === 'run', onPress);

  const tryIt = (level: number, prev: State) => {
    stopSpeaking();
    void engine.unlock().then(async (ok) => {
      if (!ok) return setState('miss2');
      setState('run');
      const r = await runner.run({
        id: 0,
        kind: 'tone',
        ear: FIRST_EAR,
        freq: 1000,
        level,
        onsetMs: uniform(rng, TIMING.minOnsetMs + 200, TIMING.maxOnsetMs),
      });
      if (!r) return;
      setState(r.heard ? 'good' : prev === 'miss' ? 'miss2' : 'miss');
    });
  };

  if (state === 'run') {
    return (
      <Screen title={t('practice.title')}>
        <ListenPad listening ear={FIRST_EAR} tapCount={tapCount} onPress={press} />
      </Screen>
    );
  }

  const text =
    state === 'good'
      ? t('practice.good')
      : state === 'miss'
        ? t('practice.miss')
        : state === 'miss2'
          ? t('practice.missAgain')
          : t('practice.lead');
  const ready = state === 'good' || state === 'miss2';

  return (
    <Screen
      title={t('practice.title')}
      onBack={onBack}
      footer={
        ready ? (
          <Button block onClick={onBegin}>
            {t('practice.begin')}
          </Button>
        ) : (
          <Button
            block
            onClick={() => tryIt(state === 'miss' ? PRACTICE_RETRY_LEVEL_HL : PRACTICE_LEVEL_HL, state)}
          >
            {state === 'miss' ? t('common:retry') : t('practice.try')}
          </Button>
        )
      }
    >
      <StepGlyph icon={state === 'good' ? CircleCheck : Pointer} />
      <Say text={text} />
      {state === 'idle' && (
        <List edge="flush" hasDividers density="compact">
          {[
            { icon: Volume1, text: t('practice.tip1') },
            { icon: Hourglass, text: t('practice.tip2') },
            { icon: Ban, text: t('practice.tip3') },
          ].map(({ icon: Icon, text: tip }) => (
            <ListItem
              key={tip}
              align="first-line"
              label={
                <Text textWrap="pretty" display="block">
                  {tip}
                </Text>
              }
              startContent={<Icon className="hearing-tipicon" size={20} strokeWidth={STROKE} aria-hidden="true" />}
            />
          ))}
        </List>
      )}
      {state === 'good' && (
        <Button block variant="ghost" onClick={() => tryIt(PRACTICE_LEVEL_HL, 'idle')}>
          {t('practice.again')}
        </Button>
      )}
    </Screen>
  );
}
