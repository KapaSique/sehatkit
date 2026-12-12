import { useEffect, useRef, useState } from 'react';
import { useT } from '../../../i18n';
import { Button, Callout, Screen } from '../../../ui';
import { measureAmbientNoise } from '../audio/noise';
import { Say } from '../components/Say';
import { classifyNoise, type NoiseLevel } from '../logic/noise';

type State =
  | { kind: 'idle' }
  | { kind: 'measuring'; spl: number; fraction: number }
  | { kind: 'done'; spl: number; level: NoiseLevel }
  | { kind: 'unavailable' };

const TONE: Record<NoiseLevel, 'pass' | 'monitor' | 'refer'> = { quiet: 'pass', ok: 'monitor', loud: 'refer' };
const ICON: Record<NoiseLevel, string> = { quiet: '✓', ok: '•', loud: '!' };

/** Meter position: 30 dB (very quiet) … 80 dB (loud street) → 0..100 %. */
const meterPct = (spl: number) => Math.max(0, Math.min(100, ((spl - 30) / 50) * 100));

/** Optional microphone check of the room. Skippable; works without permission. */
export function NoiseCheck({ onNext, onBack }: { onNext: (spl: number | null) => void; onBack: () => void }) {
  const t = useT('hearing');
  const [state, setState] = useState<State>({ kind: 'idle' });
  // Leaving the screen mid-measurement stops it and releases the microphone at once.
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const measure = async () => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setState({ kind: 'measuring', spl: 30, fraction: 0 });
    const r = await measureAmbientNoise(
      3000,
      (spl, fraction) => {
        if (!ctrl.signal.aborted) setState({ kind: 'measuring', spl, fraction });
      },
      ctrl.signal,
    );
    if (ctrl.signal.aborted) return;
    setState(r.ok ? { kind: 'done', spl: r.spl, level: classifyNoise(r.spl) } : { kind: 'unavailable' });
  };

  const measuring = state.kind === 'measuring';
  const spl = state.kind === 'measuring' || state.kind === 'done' ? state.spl : null;
  const resultText =
    state.kind === 'done' ? t(`noise.${state.level}`) : state.kind === 'unavailable' ? t('noise.denied') : '';

  return (
    <Screen
      title={t('noise.title')}
      onBack={onBack}
      footer={
        <>
          {state.kind === 'done' || state.kind === 'unavailable' ? (
            <Button block onClick={() => onNext(state.kind === 'done' ? state.spl : null)}>
              {t('common:continue')}
            </Button>
          ) : (
            <Button block variant="ghost" disabled={measuring} onClick={() => onNext(null)}>
              {t('common:skip')}
            </Button>
          )}
        </>
      }
    >
      <Say text={t('noise.lead')} />
      <div className="hearing-qicon" aria-hidden="true">
        🎤
      </div>
      {spl !== null && (
        <div className="hearing-meter" aria-hidden="true">
          <span className="hearing-meter__fill" style={{ width: `${meterPct(spl)}%` }} />
        </div>
      )}
      <div aria-live="polite">
        {measuring && <p className="hearing-center">{t('noise.measuring')}</p>}
        {state.kind === 'done' && (
          <Callout tone={TONE[state.level]} icon={ICON[state.level]}>
            {resultText}
          </Callout>
        )}
        {state.kind === 'unavailable' && <Callout icon="🎤">{resultText}</Callout>}
      </div>
      {state.kind !== 'unavailable' && (
        <Button
          block
          variant={state.kind === 'done' ? 'secondary' : 'primary'}
          disabled={measuring}
          onClick={() => void measure()}
          icon="🎤"
        >
          {state.kind === 'done' ? t('noise.again') : t('noise.measure')}
        </Button>
      )}
      <p className="hearing-small">{t('noise.private')}</p>
    </Screen>
  );
}
