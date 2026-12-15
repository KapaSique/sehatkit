import { Text } from '@astryxdesign/core/Text';
import { CircleCheck, CircleHelp, Mic, MicOff, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../../../i18n';
import { Button, Callout, Screen } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { measureAmbientNoise } from '../audio/noise';
import { StepGlyph } from '../components/marks';
import { Say } from '../components/Say';
import { classifyNoise, type NoiseLevel } from '../logic/noise';

type State =
  | { kind: 'idle' }
  | { kind: 'measuring'; spl: number; fraction: number }
  | { kind: 'done'; spl: number; level: NoiseLevel }
  | { kind: 'unavailable' };

const TONE: Record<NoiseLevel, 'pass' | 'monitor' | 'refer'> = { quiet: 'pass', ok: 'monitor', loud: 'refer' };
const ICON: Record<NoiseLevel, LucideIcon> = { quiet: CircleCheck, ok: CircleHelp, loud: TriangleAlert };
const glyph = { size: 20, strokeWidth: STROKE, 'aria-hidden': true } as const;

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

  // The button that started the check was disabled meanwhile and lost the focus: hand it to "Continue".
  const footer = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (state.kind !== 'done' && state.kind !== 'unavailable') return;
    if (document.activeElement === document.body) footer.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [state.kind]);

  const measuring = state.kind === 'measuring';
  const spl = state.kind === 'measuring' || state.kind === 'done' ? state.spl : null;
  const resultText =
    state.kind === 'done' ? t(`noise.${state.level}`) : state.kind === 'unavailable' ? t('noise.denied') : '';
  const LevelIcon = state.kind === 'done' ? ICON[state.level] : null;

  return (
    <Screen
      title={t('noise.title')}
      onBack={onBack}
      footer={
        <div ref={footer}>
          {state.kind === 'done' || state.kind === 'unavailable' ? (
            <Button block onClick={() => onNext(state.kind === 'done' ? state.spl : null)}>
              {t('common:continue')}
            </Button>
          ) : (
            <Button block variant="ghost" disabled={measuring} onClick={() => onNext(null)}>
              {t('common:skip')}
            </Button>
          )}
        </div>
      }
    >
      <StepGlyph icon={state.kind === 'unavailable' ? MicOff : Mic} />
      <Say text={t('noise.lead')} />
      {spl !== null && (
        // Instrument-style level meter (decorative; the result is given in words below).
        <div className={`hearing-meter ${state.kind === 'done' ? `hearing-meter--${state.level}` : ''}`} aria-hidden="true">
          <span className="hearing-meter__fill" style={{ inlineSize: `${meterPct(spl)}%` }} />
        </div>
      )}
      <div aria-live="polite" className="hearing-live">
        {measuring && (
          <Text as="p" color="secondary" justify="center" display="block">
            {t('noise.measuring')}
          </Text>
        )}
        {state.kind === 'done' && LevelIcon && (
          <Callout tone={TONE[state.level]} icon={<LevelIcon {...glyph} />}>
            {resultText}
          </Callout>
        )}
        {state.kind === 'unavailable' && <Callout icon={<MicOff {...glyph} />}>{resultText}</Callout>}
      </div>
      {state.kind !== 'unavailable' && (
        <Button
          block
          variant={state.kind === 'done' ? 'secondary' : 'primary'}
          disabled={measuring}
          onClick={() => void measure()}
          icon={<Mic {...glyph} />}
        >
          {state.kind === 'done' ? t('noise.again') : t('noise.measure')}
        </Button>
      )}
      <Text type="supporting" color="secondary" display="block">
        {t('noise.private')}
      </Text>
    </Screen>
  );
}
