import { useLayoutEffect, useRef } from 'react';

const focusable = (el: HTMLElement) => {
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  return el;
};

/**
 * Moving between the steps of a check swaps the whole page without changing the route, so the button that had focus
 * disappears and the page keeps its old scroll position. On every change of `step` this scrolls back to the top and
 * moves focus to what is new: the page title when it changed, otherwise the step's own question (its h2 or an element
 * marked `data-step-text`). Nothing happens on first mount (the router handles that), and a field that focused itself
 * keeps the focus. Pass `null` for a state that should leave focus and scroll alone.
 */
export function useStepFocus(step: string | number | null): void {
  const prevStep = useRef(step);
  const prevTitle = useRef<string | null>(null);
  useLayoutEffect(() => {
    const main = document.getElementById('main');
    const h1 = main?.querySelector<HTMLElement>('h1') ?? null;
    const title = h1?.textContent ?? null;
    const titleChanged = title !== prevTitle.current;
    prevTitle.current = title;
    if (prevStep.current === step) return;
    prevStep.current = step;
    if (step === null) return;
    window.scrollTo(0, 0);
    if (document.activeElement?.matches('#main input')) return;
    const text = main?.querySelector<HTMLElement>('[data-step-text], h2') ?? null;
    const target = (titleChanged ? h1 : text) ?? h1 ?? main;
    if (target) focusable(target).focus({ preventScroll: true });
  }, [step]);
}
