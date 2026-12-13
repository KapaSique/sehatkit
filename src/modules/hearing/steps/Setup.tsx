import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Cable, Headphones, Smartphone, Volume, Volume2, VolumeX, type LucideIcon } from 'lucide-react';
import { useT } from '../../../i18n';
import { Button, Callout, Screen } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { StepGlyph } from '../components/marks';
import { Say } from '../components/Say';

/** Phone volume steps drawn in the illustration; ¾ of them are on. */
const VOLUME_STEPS = 8;

/**
 * Get ready: earphones, quiet room, FIXED phone volume (~3/4). We ask for a fixed volume position instead of
 * "whatever is comfortable", because a person with hearing loss would turn it up and hide the loss
 * (see logic/calibration.ts for the calibration assumptions).
 */
export function Setup({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const t = useT('hearing');
  // The test-conditions checklist: each condition with its line drawing.
  const steps: { icon: LucideIcon; text: string }[] = [
    { icon: Headphones, text: t('setup.s1') },
    { icon: VolumeX, text: t('setup.s2') },
    { icon: Volume2, text: t('setup.s3') },
    { icon: Smartphone, text: t('setup.s4') },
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
      <List edge="flush" hasDividers>
        {steps.map(({ icon, text }) => (
          <ListItem
            key={text}
            align="first-line"
            startContent={<StepGlyph icon={icon} size="sm" />}
            label={
              <Text textWrap="pretty" display="block">
                {text}
              </Text>
            }
          />
        ))}
      </List>
      {/* Volume illustration: a phone volume rocker at ¾ (8 steps, 6 on). Always left-to-right, like the phone. */}
      <div className="hearing-volume" dir="ltr" aria-hidden="true">
        <Volume size={20} strokeWidth={STROKE} />
        <span className="hearing-volume__steps">
          {Array.from({ length: VOLUME_STEPS }, (_, k) => (
            <span key={k} className={`hearing-volume__step ${k < (VOLUME_STEPS * 3) / 4 ? 'is-on' : ''}`} />
          ))}
        </span>
        <Volume2 size={20} strokeWidth={STROKE} />
        <span className="hearing-volume__value">¾</span>
      </div>
      <Callout icon={<Cable size={20} strokeWidth={STROKE} aria-hidden="true" />}>{t('setup.wired')}</Callout>
    </Screen>
  );
}
