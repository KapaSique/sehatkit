import type { ReactNode } from 'react';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useSpeak, useSpeakOnChange } from '../../../core/voice';
import { useT } from '../../../i18n';
import { SpeakButton } from '../../../ui';

/**
 * Reads `text` aloud when it appears/changes and offers a button to repeat it. `hasOrb` shows the small
 * "SehatKit is speaking" orb: instruction and setup screens only, never a stimulus or measuring screen.
 */
export function Say({ text, hasOrb = false }: { text: string; hasOrb?: boolean }) {
  const t = useT();
  const say = useSpeak();
  useSpeakOnChange(text);
  return <SpeakButton onSpeak={() => say(text)} label={t('listen')} hasOrb={hasOrb} />;
}

/** Lead paragraph with a read-aloud button. `speak` defaults to the visible text; `hasOrb` as for `Say`. */
export function Lead({
  text,
  speak,
  hasOrb = false,
  children,
}: {
  text: string;
  speak?: string;
  hasOrb?: boolean;
  children?: ReactNode;
}) {
  return (
    <HStack gap={3} vAlign="start" className="vision-lead">
      <VStack gap={2} className="vision-lead__text">
        <Text as="p" type="large" weight="medium" display="block" textWrap="pretty">
          {text}
        </Text>
        {children}
      </VStack>
      <Say text={speak ?? text} hasOrb={hasOrb} />
    </HStack>
  );
}
