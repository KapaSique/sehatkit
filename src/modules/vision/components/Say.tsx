import type { ReactNode } from 'react';
import { useSpeak, useSpeakOnChange } from '../../../core/voice';
import { useT } from '../../../i18n';
import { SpeakButton } from '../../../ui';

/** Reads `text` aloud when it appears/changes and offers a button to repeat it. */
export function Say({ text }: { text: string }) {
  const t = useT();
  const say = useSpeak();
  useSpeakOnChange(text);
  return <SpeakButton onSpeak={() => say(text)} label={t('listen')} />;
}

/** Lead paragraph with a read-aloud button. `speak` defaults to the visible text. */
export function Lead({ text, speak, children }: { text: string; speak?: string; children?: ReactNode }) {
  return (
    <div className="vision-lead">
      <div className="vision-lead__text">
        <p>{text}</p>
        {children}
      </div>
      <Say text={speak ?? text} />
    </div>
  );
}
