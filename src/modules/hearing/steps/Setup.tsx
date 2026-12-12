import { useT } from '../../../i18n';
import { Button, Callout, Screen, Steps } from '../../../ui';
import { Say } from '../components/Say';

/**
 * Get ready: earphones, quiet room, FIXED phone volume (~3/4). We ask for a fixed volume position instead of
 * "whatever is comfortable", because a person with hearing loss would turn it up and hide the loss
 * (see logic/calibration.ts for the calibration assumptions).
 */
export function Setup({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const t = useT('hearing');
  const steps = [
    { icon: '🎧', text: t('setup.s1') },
    { icon: '🤫', text: t('setup.s2') },
    { icon: '🔊', text: t('setup.s3') },
    { icon: '📱', text: t('setup.s4') },
  ];
  return (
    <Screen
      title={t('setup.title')}
      onBack={onBack}
      footer={
        <Button block onClick={onNext}>
          {t('common:next')}
        </Button>
      }
    >
      <Say text={t('setup.lead')} speech={[t('setup.lead'), ...steps.map((s) => s.text)].join(' ')} />
      <Steps items={steps} />
      <div className="hearing-volume" aria-hidden="true">
        <span className="hearing-volume__bar">
          <span className="hearing-volume__fill" />
        </span>
        <span>¾</span>
      </div>
      <Callout icon="💡">{t('setup.wired')}</Callout>
    </Screen>
  );
}
