import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { BellRing, Check, Orbit, Thermometer, X, Zap, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useT } from '../../../i18n';
import { ChoiceGrid, Progress, Screen } from '../../../ui';
import { useStepFocus } from '../../../ui/useStepFocus';
import { AnswerLabel, StepGlyph } from '../components/marks';
import { Say } from '../components/Say';
import { RED_FLAGS, type RedFlagAnswers, type RedFlagId } from '../logic/redflags';

const ICON: Record<RedFlagId, LucideIcon> = { sudden: Zap, pain: Thermometer, tinnitus: BellRing, dizzy: Orbit };

/** Short yes/no questions asked before any tones. One question per screen, read aloud. */
export function RedFlags({
  initial,
  onDone,
  onBack,
}: {
  initial: RedFlagAnswers;
  onDone: (a: RedFlagAnswers) => void;
  onBack: () => void;
}) {
  const t = useT('hearing');
  const [i, setI] = useState(0);
  useStepFocus(i);
  const [answers, setAnswers] = useState<RedFlagAnswers>(initial);
  const q = RED_FLAGS[i];

  const choose = (v: string) => {
    const next = { ...answers, [q.id]: v === 'yes' };
    setAnswers(next);
    if (i + 1 < RED_FLAGS.length) setI(i + 1);
    else onDone(next);
  };

  return (
    <Screen title={t('flags.title')} onBack={() => (i > 0 ? setI(i - 1) : onBack())}>
      <Progress value={i} max={RED_FLAGS.length} label={t('flags.count', { n: i + 1, total: RED_FLAGS.length })} />
      <HStack gap={3} vAlign="center" hAlign="between" className="hearing-qhead">
        <Text as="p" type="supporting" color="secondary" hasTabularNumbers {...({ 'aria-live': 'polite' } as object)}>
          {t('flags.count', { n: i + 1, total: RED_FLAGS.length })}
        </Text>
        <StepGlyph icon={ICON[q.id]} />
      </HStack>
      <Say text={t(`flags.q.${q.id}`)} lead />
      <ChoiceGrid
        options={[
          { value: 'yes', label: <AnswerLabel icon={Check} text={t('common:yes')} />, ariaLabel: t('common:yes') },
          { value: 'no', label: <AnswerLabel icon={X} text={t('common:no')} />, ariaLabel: t('common:no') },
        ]}
        onChoose={choose}
      />
    </Screen>
  );
}
