import { Text } from '@astryxdesign/core/Text';
import { Headphones, Pause, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { stopSpeaking } from '../../../core/voice';
import { useT } from '../../../i18n';
import { Button, Progress, Screen } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { useStepFocus } from '../../../ui/useStepFocus';
import type { ToneEngine } from '../audio/engine';
import { sleep, TrialRunner } from '../audio/runner';
import { ListenPad } from '../components/ListenPad';
import { useListenInput } from '../components/useListenInput';
import { EarSymbol, StepGlyph } from '../components/marks';
import { Say } from '../components/Say';
import { TIMING, type Ear } from '../logic/constants';
import type { TestProcedure } from '../logic/procedure';
import { uniform, type Rng } from '../logic/rng';
import type { AdaptiveItem } from '../logic/staircase';

type Phase = 'ear' | 'run' | 'pause';

/**
 * The test loop. Asks the pure procedure for the next trial, presents it through the TrialRunner, records the
 * response, waits a random gap, repeats. Voice guidance is silenced for the whole running phase; the "now the left
 * ear" interstitial (no tones) is the only place where we speak between blocks.
 * Pauses automatically when the app goes to the background or audio is interrupted (phone call); the interrupted
 * trial is not recorded and is simply presented again.
 */
export function TestRun({
  engine,
  proc,
  rng,
  onDone,
  onStop,
}: {
  engine: ToneEngine;
  proc: TestProcedure<AdaptiveItem>;
  rng: Rng;
  onDone: () => void;
  onStop: () => void;
}) {
  const t = useT('hearing');
  const [ear, setEar] = useState<Ear>(() => proc.upcoming()?.ear ?? 'R');
  const [phase, setPhase] = useState<Phase>('ear');
  useStepFocus(`${phase}-${ear}`);
  const [listening, setListening] = useState(false);
  /** Audio stopped by the system (call, other app): the pause screen says so. */
  const [interrupted, setInterrupted] = useState(false);
  const [prog, setProg] = useState(() => ({ ...proc.earProgress(), fraction: proc.progress().fraction }));
  const runner = useMemo(() => new TrialRunner(engine), [engine]);
  const earRef = useRef(ear);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  // Main loop — runs only in the 'run' phase; cleanup cancels the trial in flight.
  useEffect(() => {
    if (phase !== 'run') return;
    let cancelled = false;
    stopSpeaking();
    void (async () => {
      while (!cancelled) {
        if (!engine.running) {
          setListening(false);
          setInterrupted(true);
          setPhase('pause');
          return;
        }
        const trial = proc.next();
        if (!trial) {
          onDoneRef.current();
          return;
        }
        if (trial.ear !== earRef.current) {
          earRef.current = trial.ear;
          setEar(trial.ear);
          setPhase('ear');
          return;
        }
        setProg({ ...proc.earProgress(), fraction: proc.progress().fraction });
        setListening(true);
        const resp = await runner.run(trial);
        if (cancelled) return;
        setListening(false);
        if (!resp) {
          // audio was interrupted mid-trial: the trial is not scored and is presented again after resuming
          setInterrupted(true);
          setPhase('pause');
          return;
        }
        proc.record(resp);
        await sleep(uniform(rng, TIMING.itiMinMs, TIMING.itiMaxMs));
      }
    })();
    return () => {
      cancelled = true;
      runner.cancel();
    };
  }, [phase, engine, proc, rng, runner]);

  // Going to the background (call, app switch) pauses the test.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) setPhase((p) => (p === 'run' ? 'pause' : p));
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const onPress = useCallback(() => runner.press(), [runner]);
  const { press, tapCount } = useListenInput(phase === 'run', onPress);

  /** Resume inside the tap handler so iOS lets audio restart. */
  const start = () => {
    stopSpeaking();
    setListening(false);
    setInterrupted(false);
    void engine.unlock().then(() => setPhase('run'));
  };

  if (phase === 'ear') {
    const key = ear === 'R' ? 'test.startR' : 'test.startL';
    return (
      <Screen
        title={t('test.title')}
        onBack={onStop}
        footer={
          <Button block onClick={start}>
            {t('common:start')}
          </Button>
        }
      >
        <Progress value={prog.fraction * 100} max={100} label={t('test.title')} />
        {/* Which ear is next: physical left/right, never mirrored in right-to-left languages. No tones play here. */}
        <div className="hearing-earstage" dir="ltr" aria-hidden="true">
          {(['L', 'R'] as const).map((side) => (
            <span key={side} className={`hearing-earside hearing-earside--${side} ${ear === side ? 'is-active' : ''}`}>
              <EarSymbol ear={side} size={22} />
              <span className="hearing-earside__letter">{side}</span>
              <span className="hearing-earside__word">{t(`test.ear.${side}`)}</span>
            </span>
          ))}
          <span className="hearing-earstage__head">
            <Headphones size={52} strokeWidth={STROKE} />
          </span>
        </div>
        <Say text={t(key)} speech={`${t(key)} ${t('test.reminder')}`} lead />
        <Text color="secondary" textWrap="pretty" display="block">
          {t('test.reminder')}
        </Text>
      </Screen>
    );
  }

  if (phase === 'pause') {
    return (
      <Screen
        title={interrupted ? t('test.interrupted') : t('test.paused')}
        footer={
          <>
            <Button block onClick={start}>
              {t('common:continue')}
            </Button>
            <Button block variant="ghost" onClick={onStop}>
              {t('test.stop')}
            </Button>
          </>
        }
      >
        <StepGlyph icon={interrupted ? VolumeX : Pause} />
        <Say text={interrupted ? t('test.interruptedLead') : t('test.pausedLead')} />
      </Screen>
    );
  }

  return (
    <Screen
      title={t('test.title')}
      onBack={() => setPhase('pause')}
      footer={
        <Button
          block
          variant="ghost"
          size="md"
          icon={<Pause size={18} strokeWidth={STROKE} aria-hidden="true" />}
          onClick={() => setPhase('pause')}
        >
          {t('test.pause')}
        </Button>
      }
    >
      <Progress value={prog.fraction * 100} max={100} label={t('test.title')} />
      {/* Progress changes once per frequency block, never with tone timing. */}
      <Text as="p" type="supporting" color="secondary" justify="center" display="block" hasTabularNumbers {...({ 'aria-live': 'polite' } as object)}>
        {t('test.progress', { ear: t(`test.ear.${ear}`), n: prog.n, total: prog.total })}
      </Text>
      <ListenPad listening={listening} ear={ear} tapCount={tapCount} onPress={press} />
    </Screen>
  );
}
