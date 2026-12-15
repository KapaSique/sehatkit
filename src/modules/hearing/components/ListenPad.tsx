import { Ear as EarIcon } from 'lucide-react';
import { useT } from '../../../i18n';
import { STROKE } from '../../../ui/icons';
import type { Ear } from '../logic/constants';
import { EarSymbol } from './marks';

/**
 * The response surface: one huge button (most of the screen) — tap anywhere on it, or press Space / Enter.
 * It is completely static: no breathing, no pulse, nothing that moves or changes with a tone. Only the small
 * state line under the label changes, when a listening window opens or closes (the tone starts at a random moment
 * inside the window, and silent catch trials open the same window). Tap feedback is identical for every tap, so
 * nothing on screen reveals when (or whether) a tone plays.
 * The ear tag sits on the physical side of the ear being tested (left top corner for the left ear), also in
 * right-to-left languages.
 * The button's name is the ear and the instruction. The state line is drawn by CSS, outside that name: a screen reader
 * that announced "Listening…" would talk over the tone.
 */
export function ListenPad({
  listening,
  ear,
  tapCount,
  onPress,
}: {
  listening: boolean;
  ear: Ear;
  tapCount: number;
  onPress: () => void;
}) {
  const t = useT('hearing');
  return (
    <button
      type="button"
      className="hearing-pad"
      data-step-text
      data-state={listening ? t('test.listening') : t('test.wait')}
      onPointerDown={onPress}
      onClick={onPress}
      aria-label={`${t(`test.ear.${ear}`)}. ${t('test.tap')}`}
    >
      {tapCount > 0 && <span key={tapCount} className="hearing-pad__tap" aria-hidden="true" />}
      <span className={`hearing-pad__ear hearing-pad__ear--${ear}`} dir="ltr" aria-hidden="true">
        <EarSymbol ear={ear} size={18} />
        {t(`test.ear.${ear}`)}
      </span>{' '}
      <span className="hearing-pad__mark" aria-hidden="true">
        <EarIcon size={60} strokeWidth={STROKE} />
      </span>
      <span className="hearing-pad__label">{t('test.tap')}</span>
    </button>
  );
}
