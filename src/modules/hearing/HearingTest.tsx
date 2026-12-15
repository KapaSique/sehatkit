import { useEffect, useMemo, useState } from 'react';
import type { ModuleProps } from '../../core/types';
import { useStepFocus } from '../../ui/useStepFocus';
import { ToneEngine } from './audio/engine';
import './hearing.css';
import { buildHearingResult } from './logic/metrics';
import {
  createFullProcedure,
  createQuickProcedure,
  fullResults,
  quickResults,
  type FullProcedure,
  type QuickProcedure,
} from './logic/procedure';
import type { RedFlagAnswers } from './logic/redflags';
import { mulberry32 } from './logic/rng';
import type { HearingMode, HearingOutcome } from './logic/triage';
import { Intro } from './steps/Intro';
import { ModeSelect } from './steps/ModeSelect';
import { NoiseCheck } from './steps/NoiseCheck';
import { Practice } from './steps/Practice';
import { RedFlags } from './steps/RedFlags';
import { ResultScreen, type FinalResult } from './steps/ResultScreen';
import { Setup } from './steps/Setup';
import { SoundCheck } from './steps/SoundCheck';
import { TestRun } from './steps/TestRun';

type Step = 'intro' | 'flags' | 'setup' | 'noise' | 'sound' | 'mode' | 'practice' | 'test' | 'result';

type Running = { mode: 'full'; proc: FullProcedure } | { mode: 'quick'; proc: QuickProcedure };

/**
 * Hearing screen flow:
 * intro → red-flag questions → get ready → (optional) room noise → sound + left/right check → choose quick/full →
 * practice → test → result → onComplete(TestResult).
 */
export function HearingTest({ person, onComplete, onExit }: ModuleProps) {
  const [engine] = useState(() => new ToneEngine());
  useEffect(() => () => engine.close(), [engine]);
  // Fresh random seed per session; the logic itself is deterministic for a given seed (tests).
  const rng = useMemo(() => mulberry32((Math.random() * 2 ** 32) >>> 0), []);

  const [step, setStep] = useState<Step>('intro');
  useStepFocus(step);
  const [flags, setFlags] = useState<RedFlagAnswers>({});
  const [noiseSpl, setNoiseSpl] = useState<number | null>(null);
  const [mode, setMode] = useState<HearingMode>('quick');
  const [include8k, setInclude8k] = useState(false);
  const [running, setRunning] = useState<Running | null>(null);
  const [final, setFinal] = useState<FinalResult | null>(null);

  const finish = (outcome: HearingOutcome) => {
    setFinal({ outcome, ...buildHearingResult(outcome) });
    setStep('result');
  };

  const startTest = (m: HearingMode) => {
    setMode(m);
    setRunning(
      m === 'full'
        ? { mode: 'full', proc: createFullProcedure({ rng, include8k }) }
        : { mode: 'quick', proc: createQuickProcedure({ rng }) },
    );
    setStep('test');
  };

  const testDone = () => {
    if (!running) return;
    const base = { redFlags: flags, age: person.age, stats: { ...running.proc.stats }, noiseSpl };
    finish(
      running.mode === 'full'
        ? { ...base, mode: 'full', full: fullResults(running.proc) }
        : { ...base, mode: 'quick', quick: quickResults(running.proc) },
    );
  };

  switch (step) {
    case 'intro':
      return <Intro onStart={() => setStep('flags')} onBack={onExit} />;
    case 'flags':
      return (
        <RedFlags
          initial={flags}
          onBack={() => setStep('intro')}
          onDone={(a) => {
            setFlags(a);
            setStep('setup');
          }}
        />
      );
    case 'setup':
      return <Setup onNext={() => setStep('noise')} onBack={() => setStep('flags')} />;
    case 'noise':
      return (
        <NoiseCheck
          onBack={() => setStep('setup')}
          onNext={(spl) => {
            setNoiseSpl(spl);
            setStep('sound');
          }}
        />
      );
    case 'sound':
      return (
        <SoundCheck
          engine={engine}
          rng={rng}
          onBack={() => setStep('noise')}
          onDone={() => setStep('mode')}
          onNoSound={() =>
            finish({
              mode: 'nosound',
              redFlags: flags,
              age: person.age,
              stats: { toneTrials: 0, catchTrials: 0, catchFalseAlarms: 0, earlyPresses: 0 },
              noiseSpl,
            })
          }
        />
      );
    case 'mode':
      return (
        <ModeSelect
          mode={mode}
          include8k={include8k}
          onChange={(m, h) => {
            setMode(m);
            setInclude8k(h);
          }}
          onBack={() => setStep('sound')}
          onNext={() => setStep('practice')}
        />
      );
    case 'practice':
      return (
        <Practice engine={engine} rng={rng} onBack={() => setStep('mode')} onBegin={() => startTest(mode)} />
      );
    case 'test':
      return running ? (
        <TestRun
          engine={engine}
          proc={running.proc}
          rng={rng}
          onDone={testDone}
          onStop={() => setStep('mode')}
        />
      ) : null;
    case 'result':
      return final ? (
        <ResultScreen
          final={final}
          onSave={() => onComplete(final.result)}
          onFullCheck={() => startTest('full')}
          onAgain={() => setStep('mode')}
        />
      ) : null;
  }
}
