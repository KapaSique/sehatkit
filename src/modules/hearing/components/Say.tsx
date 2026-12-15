import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Info } from 'lucide-react';
import type { Status } from '../../../core/types';
import { useSpeak, useSpeakOnChange } from '../../../core/voice';
import { useT } from '../../../i18n';
import { Callout, SpeakButton } from '../../../ui';
import { STATUS_ICON, STROKE } from '../../../ui/icons';

/**
 * The main instruction of a screen: shown as large text, read aloud automatically when it appears/changes, with a
 * speaker button to repeat it. `speech` lets a screen read more than the visible line (e.g. a list of steps).
 * `tone` shows it as a coloured callout with a status glyph (feedback messages); `lead` sets it in the display face
 * (questions, the result summary).
 * Only ONE auto-speaking Say per screen (each new utterance cancels the previous one). Never rendered while tones play.
 */
export function Say({
  text,
  speech,
  auto = true,
  tone,
  lead,
}: {
  text: string;
  speech?: string;
  auto?: boolean;
  tone?: Status | 'brand';
  lead?: boolean;
}) {
  const t = useT('hearing');
  const say = useSpeak();
  const spoken = speech ?? text;
  useSpeakOnChange(auto ? spoken : undefined);
  const line = (
    <HStack gap={3} vAlign="start" className="hearing-say">
      <Text
        as="p"
        type="large"
        weight={lead ? undefined : 'normal'}
        textWrap="pretty"
        className={`hearing-say__text ${lead ? 'hearing-say__text--lead' : ''}`}
        {...({ 'aria-live': tone ? 'polite' : undefined, 'data-step-text': '' } as object)}
      >
        {text}
      </Text>
      <SpeakButton onSpeak={() => say(spoken)} label={t('common:listen')} />
    </HStack>
  );
  if (!tone) return line;
  const Glyph = tone === 'brand' ? Info : STATUS_ICON[tone];
  return (
    <Callout tone={tone} icon={<Glyph size={22} strokeWidth={STROKE} aria-hidden="true" />}>
      {line}
    </Callout>
  );
}
