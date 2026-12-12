import type { Status } from '../../../core/types';
import { useSpeak, useSpeakOnChange } from '../../../core/voice';
import { useT } from '../../../i18n';
import { SpeakButton } from '../../../ui';

/**
 * The main instruction of a screen: shown as large text, read aloud automatically when it appears/changes, with a
 * speaker button to repeat it. `speech` lets a screen read more than the visible line (e.g. a list of steps).
 * `tone` shows it as a coloured callout (feedback messages).
 * Only ONE auto-speaking Say per screen (each new utterance cancels the previous one). Never rendered while tones play.
 */
export function Say({
  text,
  speech,
  auto = true,
  tone,
}: {
  text: string;
  speech?: string;
  auto?: boolean;
  tone?: Status | 'brand';
}) {
  const t = useT('hearing');
  const say = useSpeak();
  const spoken = speech ?? text;
  useSpeakOnChange(auto ? spoken : undefined);
  return (
    <div className={`hearing-say ${tone ? `sk-callout sk-callout--${tone}` : ''}`}>
      <p className="hearing-say__text" aria-live={tone ? 'polite' : undefined}>
        {text}
      </p>
      <SpeakButton onSpeak={() => say(spoken)} label={t('common:listen')} />
    </div>
  );
}
