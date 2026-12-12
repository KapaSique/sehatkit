import type { Dir } from '../logic/staircase';
import { useT } from '../../../i18n';

/** Arrow drawn in SVG so it never mirrors in right-to-left languages (directions are physical). */
export function Arrow({ dir }: { dir: Dir }) {
  const rot = { right: 0, down: 90, left: 180, up: 270 }[dir];
  return (
    <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" focusable="false">
      <g transform={`rotate(${rot} 12 12)`}>
        <path d="M4 12h14M12 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/**
 * Four big physical-direction buttons in a cross plus a middle "can't see" button.
 * `dir="ltr"` pins the layout: in Urdu/Arabic the left button must stay on the left.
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
    </button>
  );
  return (
    <div className="vision-pad" dir="ltr" role="group" aria-label={t('test.pad')}>
      {btn('up')}
      {btn('left')}
      <button type="button" className="vision-pad__btn vision-pad__mid" disabled={disabled} onClick={() => onAnswer(null)}>
        <span aria-hidden="true" className="vision-pad__q">?</span>
        <span className="vision-pad__midlabel">{cantSeeLabel}</span>
      </button>
      {btn('right')}
      {btn('down')}
    </div>
  );
}
