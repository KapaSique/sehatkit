import { useEffect, useState } from 'react';

/** Route argument of the sample person: #/r/example shows the results, #/card/example the referral card. */
export const EXAMPLE = 'example';

/**
 * Minimal hash router (works offline and on any static host).
 * Routes:
 *   #/                 home
 *   #/onboarding       first-run
 *   #/profile          who is being screened
 *   #/test/<testId>    run a screening module
 *   #/results          results of current screening
 *   #/card             referral card (QR); #/card/example the card of the sample person
 *   #/r/<payload>      read-only view of a scanned card; #/r/example the sample result
 *   #/chw              community health worker register
 *   #/settings         settings
 *   #/about            how it works / evidence / privacy
 */
export function parseHash(hash: string): string[] {
  return hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
}

/** Query string of the hash route, e.g. #/results?just=hearing → URLSearchParams. */
export function getQuery(): URLSearchParams {
  const q = location.hash.split('?')[1];
  return new URLSearchParams(q ?? '');
}

export function navigate(path: string): void {
  const target = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`;
  if (location.hash !== target) location.hash = target;
  window.scrollTo(0, 0);
}

export function useRoute(): string[] {
  const [parts, setParts] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setParts(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}
