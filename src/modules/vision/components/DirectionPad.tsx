import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeOff, type LucideIcon } from 'lucide-react';
import type { Dir } from '../logic/staircase';
import { useT } from '../../../i18n';

const ARROW: Record<Dir, LucideIcon> = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight };

/** Physical-direction arrow. Never gets `sk-flip`: directions are physical and must not mirror in RTL. */
export function Arrow({ dir }: { dir: Dir }) {
  const Glyph = ARROW[dir];
  return <Glyph size={30} strokeWidth={2.25} aria-hidden="true" focusable="false" />;
}

/**
 * Four big physical-direction buttons in a cross plus a middle "can't see" button.
 * `dir="ltr"` pins the layout: in Urdu/Arabic the left button must stay on the left.
 * All five buttons look the same (size, colour, no selected state, no motion), so no answer is suggested.
 */
export function DirectionPad({
  onAnswer,
  disabled,
  cantSeeLabel,
}: {
  onAnswer: (d: Dir | null) => void;
  disabled?: boolean;
  cantSeeLabel: string;
}) {
  const t = useT('vision');
  const btn = (d: Dir) => (
    <button
      type="button"
      className={`vision-pad__btn vision-pad__btn--${d}`}
      aria-label={t(`dir.${d}`)}
      disabled={disabled}
      onClick={() => onAnswer(d)}
    >
      <Arrow dir={d} />
      <span className="vision-pad__word" aria-hidden="true">
        {t(`dir.${d}`)}
      </span>
    </button>
  );
  return (
    <div className="vision-pad" dir="ltr" role="group" aria-label={t('test.pad')}>
      {btn('up')}
      {btn('left')}
      <button type="button" className="vision-pad__btn vision-pad__mid" disabled={disabled} onClick={() => onAnswer(null)}>
        <EyeOff className="vision-pad__q" size={22} strokeWidth={2} aria-hidden="true" />
        <span className="vision-pad__midlabel">{cantSeeLabel}</span>
      </button>
      {btn('right')}
      {btn('down')}
    </div>
  );
}
