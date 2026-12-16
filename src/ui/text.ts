import { Children, isValidElement, type ReactNode } from 'react';

/** Plain text of a React node, for accessible labels when the visible content is rich. */
export function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return Children.toArray(node).map(textOf).join('');
}

/** Digits of Arabic, Urdu and Hindi keyboards as 0–9. */
const latinDigits = (s: string): string =>
  s.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/g, (d) => {
    const c = d.charCodeAt(0);
    return String(c - (c >= 0x966 ? 0x966 : c >= 0x6f0 ? 0x6f0 : 0x660));
  });

/**
 * What a whole-number field keeps of the typed text: the digits before anything else, so "4.5" is 4 (completed years)
 * and never 45.
 */
export const wholeNumber = (typed: string): string => /^\d{0,3}/.exec(latinDigits(typed))![0];

/**
 * What such a field shows while typing: the number and a decimal separator after it. The separator has to stay, or the
 * next digit would join the number ("4," → "4" → "45").
 */
export const wholeNumberTyped = (typed: string): string => /^(?:\d{1,3}[.,\u066b\u060c]?)?/.exec(latinDigits(typed))![0];
