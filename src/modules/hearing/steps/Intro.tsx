import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Clock, Ear, Headphones, VolumeX, type LucideIcon } from 'lucide-react';
import { useT } from '../../../i18n';
import { Button, Screen } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { InkTheme } from '../../../ui/theme';
import { StepGlyph } from '../components/marks';
import { Say } from '../components/Say';

export function Intro({ onStart, onBack }: { onStart: () => void; onBack: () => void }) {
  const t = useT('hearing');
  const needs: { icon: LucideIcon; text: string }[] = [
    { icon: Headphones, text: t('common:need.headphones') },
    { icon: VolumeX, text: t('common:need.quiet') },
    { icon: Clock, text: t('intro.time') },
  ];
  return (
    <Screen
      title={t('intro.title')}
      onBack={onBack}
      footer={
        <Button block onClick={onStart}>
          {t('common:start')}
        </Button>
      }
    >
      <Say text={t('intro.lead')} speech={`${t('intro.lead')} ${t('intro.why')}`} />

      {/* The one ink surface of this screen: why hearing matters, set as an editorial pull-quote. */}
      <InkTheme>
        <section className="hearing-ink">
          <VStack gap={3}>
            <span className="hearing-ink__mark" aria-hidden="true">
              <Ear size={26} strokeWidth={STROKE} />
            </span>
            <Heading level={2} textWrap="balance" className="hearing-ink__stat">
              {t('intro.stat')}
            </Heading>
            <Text color="secondary" textWrap="pretty" display="block">
              {t('intro.why')}
            </Text>
          </VStack>
        </section>
      </InkTheme>

      <section className="hearing-needs" aria-labelledby="hearing-need-title">
        <Heading level={2} className="hearing-subhead" {...({ id: 'hearing-need-title' } as object)}>
          {t('intro.need')}
        </Heading>
        <List edge="flush" hasDividers density="compact">
          {needs.map(({ icon: Icon, text }) => (
            <ListItem
              key={text}
              label={<Text type="label">{text}</Text>}
              startContent={<StepGlyph icon={Icon} size="xs" />}
            />
          ))}
        </List>
      </section>

      <Text type="supporting" color="secondary" display="block" textWrap="pretty">
        {t('common:disclaimer')}
      </Text>
    </Screen>
  );
}
