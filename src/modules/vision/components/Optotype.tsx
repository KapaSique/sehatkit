import { E_PATH, rotationFor } from '../logic/optotype';
import type { Dir } from '../logic/staircase';

/**
 * Tumbling E at an exact CSS-pixel height. Always black on white (physically meaningful contrast, ~100 %),
 * independent of the app's high-contrast theme. The accessible name never reveals the direction.
 */
export function Optotype({ dir, sizePx, label }: { dir: Dir; sizePx: number; label: string }) {
  return (
    <svg
      className="vision-optotype"
      width={sizePx}
      height={sizePx}
      viewBox="0 0 5 5"
      role="img"
      aria-label={label}
      focusable="false"
    >
      <path d={E_PATH} fill="#000" transform={`rotate(${rotationFor(dir)} 2.5 2.5)`} />
    </svg>
  );
}
