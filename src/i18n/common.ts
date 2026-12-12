import type { Strings } from '../core/types';

/**
 * App-wide strings (namespace "common"). Owned by the app shell.
 * Modules register their own namespaces; use `t('common:key')` from a module to reach these.
 */
export const common: Strings = {
  en: {
    appName: 'SehatKit',
    tagline: 'Free health screening with just a phone',
    back: 'Back',
    next: 'Next',
    start: 'Start',
    continue: 'Continue',
    done: 'Done',
    skip: 'Skip',
    retry: 'Try again',
    cancel: 'Cancel',
    close: 'Close',
    yes: 'Yes',
    no: 'No',
    listen: 'Read aloud',
    minutes: '{n} min',
    'status.pass': 'Looks fine',
    'status.monitor': 'Keep an eye',
    'status.refer': 'See a health worker',
    'status.urgent': 'See a clinic soon',
    'status.inconclusive': 'Not completed',
    'need.headphones': 'Headphones',
    'need.camera': 'Camera',
    'need.card': 'Any bank/ID card',
    'need.quiet': 'Quiet place',
    'need.helper': 'A helper',
    'need.light': 'Good light',
    disclaimer: 'Screening, not diagnosis. Results help you decide when to see a health worker.',
  },
};
