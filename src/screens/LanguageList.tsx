import { Text } from '@astryxdesign/core/Text';
import { Check } from 'lucide-react';
import { LANGS, RTL_LANGS } from '../core/settings';
import type { Lang } from '../core/types';
import './shell.css';

export function LanguageList({ value, onPick }: { value: Lang; onPick: (l: Lang) => void }) {
  return (
    <ul className="sk-langlist" role="list">
      {LANGS.map((l) => {
        const on = l.code === value;
        return (
          <li key={l.code}>
            <button
              type="button"
              className="sk-langopt"
              aria-pressed={on}
              data-autofocus={on ? true : undefined}
              onClick={() => onPick(l.code)}
            >
              <span className="sk-langopt__text">
                <Text
                  type="large"
                  className="sk-langopt__native"
                  {...({ lang: l.code, dir: RTL_LANGS.includes(l.code) ? 'rtl' : 'ltr' } as object)}
                >
                  {l.native}
                </Text>
                {l.native !== l.english && (
                  <Text type="supporting" className="sk-langopt__en" {...({ lang: 'en' } as object)}>
                    {l.english}
                  </Text>
                )}
              </span>
              <span className="sk-langopt__mark" aria-hidden="true">
                {on && <Check size={16} strokeWidth={2.5} />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
