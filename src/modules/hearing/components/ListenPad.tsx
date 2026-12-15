import { Ear as EarIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
    <button type="button" className="hearing-pad" data-step-text onPointerDown={onPress} onClick={onPress} aria-label={t('test.tap')}>
      {tapCount > 0 && <span key={tapCount} className="hearing-pad__tap" aria-hidden="true" />}
      <span className={`hearing-pad__ear hearing-pad__ear--${ear}`} dir="ltr" aria-hidden="true">
        <EarSymbol ear={ear} size={18} />
        {t(`test.ear.${ear}`)}
      </span>
      <span className="hearing-pad__mark" aria-hidden="true">
        <EarIcon size={60} strokeWidth={STROKE} />
      </span>
      <span className="hearing-pad__label">{t('test.tap')}</span>
      <span className="hearing-pad__state">{listening ? t('test.listening') : t('test.wait')}</span>
    </button>
  );
}

/**
 * Response input for a listening screen: returns a de-duplicated `press` (pointerdown + click + key events of one
 * physical press count once) and a counter that drives the tap feedback. While `active`, Space / Enter anywhere on the
 * page also responds (keyboard and switch-access users).
 */
export function useListenInput(active: boolean, onPress: () => void): { press: () => void; tapCount: number } {
  const [tapCount, setTapCount] = useState(0);
  const last = useRef(-Infinity);
  const press = useCallback(() => {
    const now = performance.now();
    if (now - last.current < 250) return;
    last.current = now;
    setTapCount((n) => n + 1);
    onPress();
  }, [onPress]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        press();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, press]);

  return { press, tapCount };
}
