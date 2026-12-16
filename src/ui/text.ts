import { Children, isValidElement, type ReactNode } from 'react';

/** Plain text of a React node, for accessible labels when the visible content is rich. */
export function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return Children.toArray(node).map(textOf).join('');
}

/**
 * What a whole-number field keeps of the typed text: the digits before anything else, so "4.5" is 4 (completed years)
 * and never 45.
 */
export const wholeNumber = (typed: string): string => /^\d{0,3}/.exec(typed)![0];
