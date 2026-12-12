import { useState } from 'react';
import { stopSpeaking } from '../../../core/voice';
import { useT } from '../../../i18n';
import { Button, Callout, ChoiceGrid, Progress, Screen } from '../../../ui';
import type { ToneEngine } from '../audio/engine';
import { Say } from '../components/Say';
import { REFERENCE_LEVEL_HL, type Ear } from '../logic/constants';
import { evaluateEarCheck, makeEarCheckSequence, type EarAnswer, type EarCheckVerdict } from '../logic/earcheck';
import type { Rng } from '../logic/rng';

const REF_FREQ = 1000;

/**
 * Two checks before testing:
 * 1. Reference tone in both ears at ~60 dB HL (est.): sound works and is not too loud at the guided volume.
 *    This is a sanity check, NOT a loudness calibration (see logic/calibration.ts).
 * 2. Left/right check: 3 sounds, each in one random ear; the person taps where they heard it.
 */
export function SoundCheck({
  engine,
  rng,
  onDone,
  onNoSound,
  onBack,
}: {
  engine: ToneEngine;
  rng: Rng;
  onDone: () => void;
  onNoSound: () => void;
  onBack: () => void;
}) {
  const t = useT('hearing');
  const [phase, setPhase] = useState<'ref' | 'ears'>('ref');
  const [audioFailed, setAudioFailed] = useState(false);

  // Reference tone state.
  const [refPlayed, setRefPlayed] = useState(false);
  const [refAnswer, setRefAnswer] = useState<'loud' | 'none' | null>(null);
  const [cantHearCount, setCantHearCount] = useState(0);

  // Left/right check state.
  const [seq, setSeq] = useState<Ear[]>(() => makeEarCheckSequence(rng));
  const [answers, setAnswers] = useState<EarAnswer[]>([]);
  const [earPlayed, setEarPlayed] = useState(false);
  const [attempts, setAttempts] = useState(1);
  const verdict: EarCheckVerdict | null = answers.length >= seq.length ? evaluateEarCheck(seq, answers) : null;

  /** Unlock audio inside the tap handler (iOS), then schedule the tone. */
  const play = (route: Ear | 'both') => {
    stopSpeaking();
    void engine.unlock().then((ok) => {
      if (!ok) return setAudioFailed(true);
      engine.playTone({ freq: REF_FREQ, dbHL: REFERENCE_LEVEL_HL, route, delayMs: 150 });
    });
  };

  const restartEarCheck = () => {
    setSeq(makeEarCheckSequence(rng));
    setAnswers([]);
    setEarPlayed(false);
    setAttempts((a) => a + 1);
  };

  if (audioFailed) {
    return (
      <Screen title={t('check.title')} onBack={onBack}>
        <Callout tone="inconclusive" icon="🔇">
          {t('check.noAudio')}
        </Callout>
        <Button block variant="secondary" onClick={onBack}>
          {t('common:back')}
        </Button>
      </Screen>
    );
  }

  if (phase === 'ref') {
    const msg = refAnswer === 'loud' ? t('check.tooLoud') : refAnswer === 'none' ? t('check.cantHear') : null;
    return (
      <Screen title={t('check.title')} onBack={onBack}>
        <Say text={msg ?? t('check.lead')} tone={msg ? 'monitor' : undefined} />
        <Button
          block
          icon="▶"
          variant={refPlayed ? 'secondary' : 'primary'}
          onClick={() => {
            play('both');
            setRefPlayed(true);
            setRefAnswer(null);
          }}
        >
          {t('check.play')}
        </Button>
        {refPlayed && (
          <>
            <h2 className="hearing-h2">{t('check.how')}</h2>
            <ChoiceGrid
              columns={3}
              options={[
                { value: 'good', label: <span className="hearing-choice">👍<small>{t('check.good')}</small></span>, ariaLabel: t('check.good') },
                { value: 'loud', label: <span className="hearing-choice">🔊<small>{t('check.loud')}</small></span>, ariaLabel: t('check.loud') },
                { value: 'none', label: <span className="hearing-choice">🔇<small>{t('check.none')}</small></span>, ariaLabel: t('check.none') },
              ]}
              onChoose={(v) => {
                if (v === 'good') return setPhase('ears');
                setRefPlayed(false);
                setRefAnswer(v === 'loud' ? 'loud' : 'none');
                if (v === 'none') setCantHearCount((n) => n + 1);
              }}
            />
          </>
        )}
        {cantHearCount >= 2 && (
          <Button block variant="ghost" onClick={onNoSound}>
            {t('check.giveUp')}
          </Button>
        )}
      </Screen>
    );
  }

  // ---- Left / right check ----
  const i = answers.length;
  const earButtons: { value: EarAnswer; label: string; side?: string }[] = [
    { value: 'L', label: t('ears.left'), side: 'L' },
    { value: 'R', label: t('ears.right'), side: 'R' },
    { value: 'both', label: t('ears.both') },
    { value: 'none', label: t('ears.nothing') },
  ];

  if (verdict) {
    const msgKey: Record<EarCheckVerdict, string> = {
      ok: 'ears.ok',
      reversed: 'ears.reversed',
      mono: 'ears.mono',
      'silent-L': 'ears.silentLeft',
      'silent-R': 'ears.silentRight',
      none: 'check.cantHear',
      unclear: 'ears.unclear',
    };
    const ok = verdict === 'ok';
    const canContinueAnyway = verdict === 'silent-L' || verdict === 'silent-R' || (verdict === 'unclear' && attempts >= 2);
    return (
      <Screen
        title={t('ears.title')}
        onBack={() => setPhase('ref')}
        footer={
          ok ? (
            <Button block onClick={onDone}>
              {t('common:continue')}
            </Button>
          ) : undefined
        }
      >
        <div className="hearing-qicon" aria-hidden="true">
          {ok ? '✅' : '⚠️'}
        </div>
        <Say text={t(msgKey[verdict])} tone={ok ? 'pass' : 'monitor'} />
        {verdict === 'reversed' && (
          <>
            <Button block onClick={restartEarCheck}>
              {t('ears.swapSelf')}
            </Button>
            <Button
              block
              variant="secondary"
              onClick={() => {
                engine.swapped = !engine.swapped;
                restartEarCheck();
              }}
            >
              {t('ears.swapApp')}
            </Button>
          </>
        )}
        {!ok && verdict !== 'reversed' && (
          <Button block variant={canContinueAnyway ? 'secondary' : 'primary'} onClick={restartEarCheck}>
            {t('common:retry')}
          </Button>
        )}
        {canContinueAnyway && (
          <Button block variant="ghost" onClick={onDone}>
            {t('ears.continueAnyway')}
          </Button>
        )}
        {verdict === 'none' && (
          <Button block variant="ghost" onClick={onNoSound}>
            {t('check.giveUp')}
          </Button>
        )}
      </Screen>
    );
  }

  return (
    <Screen title={t('ears.title')} onBack={() => setPhase('ref')}>
      <Progress value={i} max={seq.length} label={t('ears.play', { n: i + 1, total: seq.length })} />
      <Say text={earPlayed ? t('ears.q') : t('ears.lead')} />
      <Button
        block
        icon="▶"
        variant={earPlayed ? 'secondary' : 'primary'}
        onClick={() => {
          play(seq[i]);
          setEarPlayed(true);
        }}
      >
        {t('ears.play', { n: i + 1, total: seq.length })}
      </Button>
      {earPlayed && (
        // Physical left/right: never mirrored in right-to-left languages.
        <div className="hearing-ears" dir="ltr" role="group" aria-label={t('ears.q')}>
          {earButtons.map((b) => (
            <button
              key={b.value}
              type="button"
              className={`hearing-earbtn ${b.side ? `hearing-earbtn--${b.side}` : 'hearing-earbtn--other'}`}
              onClick={() => {
                setAnswers((a) => [...a, b.value]);
                setEarPlayed(false);
              }}
            >
              {b.side && (
                <span className="hearing-earbtn__side" aria-hidden="true">
                  {b.side === 'L' ? '◀ L' : 'R ▶'}
                </span>
              )}
              <span>{b.label}</span>
            </button>
          ))}
        </div>
      )}
    </Screen>
  );
}
