import type { LucideIcon } from 'lucide-react';
import { STROKE } from '../../../ui/icons';
import type { Ear } from '../logic/constants';

/**
 * Small visual vocabulary of the hearing module.
 * - StepGlyph: the line drawing of a step — one ink Lucide icon on a paper tile (decorative, aria-hidden).
 * - EarSymbol: the audiogram ear symbols (ASHA): right ear = O, left ear = X. Used everywhere an ear is named
 *   (left/right check, test, chart, grid), so shape AND colour tell the ears apart, never colour alone.
 */

export function StepGlyph({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'xs' | 'sm' | 'md' }) {
  return (
    <span className={`hearing-glyph hearing-glyph--${size}`} aria-hidden="true">
      <Icon size={size === 'xs' ? 18 : size === 'sm' ? 22 : 30} strokeWidth={STROKE} focusable="false" />
    </span>
  );
}

export function EarSymbol({ ear, size = 16 }: { ear: Ear; size?: number }) {
  return (
    <svg className={`hearing-sym hearing-sym--${ear}`} width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {ear === 'R' ? <circle cx="8" cy="8" r="5.5" /> : <path d="M3 3L13 13M13 3L3 13" />}
    </svg>
  );
}

/** Icon over a word: the content of a large answer button (yes / no, how did it sound). */
export function AnswerLabel({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <span className="hearing-choice">
      <Icon size={26} strokeWidth={STROKE} aria-hidden="true" focusable="false" />
      <span className="hearing-choice__text">{text}</span>
    </span>
  );
}
