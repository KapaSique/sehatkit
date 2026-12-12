import { useState } from 'react';
import { useT } from '../../../i18n';
import { ChoiceGrid, Progress, Screen } from '../../../ui';
import { Say } from '../components/Say';
import { RED_FLAGS, type RedFlagAnswers, type RedFlagId } from '../logic/redflags';

const ICON: Record<RedFlagId, string> = { sudden: '⚡', pain: '🤕', tinnitus: '🔔', dizzy: '💫' };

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
      <p className="hearing-small" aria-live="polite">
        {t('flags.count', { n: i + 1, total: RED_FLAGS.length })}
      </p>
      <div className="hearing-qicon" aria-hidden="true">
        {ICON[q.id]}
      </div>
      <Say text={t(`flags.q.${q.id}`)} />
      <ChoiceGrid
        options={[
          { value: 'yes', label: t('common:yes') },
          { value: 'no', label: t('common:no') },
        ]}
        onChoose={choose}
      />
    </Screen>
  );
}
