import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { HStack } from '@astryxdesign/core/HStack';
import { SelectableCard } from '@astryxdesign/core/SelectableCard';
import { SelectableCardGroup } from '@astryxdesign/core/SelectableCardGroup';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ChartSpline, Timer, type LucideIcon } from 'lucide-react';
import { useT } from '../../../i18n';
import { Button, Screen } from '../../../ui';
import { StepGlyph } from '../components/marks';
import { Say } from '../components/Say';
import type { HearingMode } from '../logic/triage';

/** Quick = a short timed screen; full = draws the hearing chart. */
const MODE_ICON: Record<HearingMode, LucideIcon> = { quick: Timer, full: ChartSpline };
const MODES: HearingMode[] = ['quick', 'full'];

export function ModeSelect({
  mode,
  include8k,
  onChange,
  onNext,
  onBack,
}: {
  mode: HearingMode;
  include8k: boolean;
  onChange: (mode: HearingMode, include8k: boolean) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const t = useT('hearing');
  return (
    <Screen
      title={t('mode.title')}
      onBack={onBack}
      footer={
        <Button block onClick={onNext}>
          {t('common:next')}
        </Button>
      }
    >
      <Say text={t('mode.lead')} />
      {/* Radio group (arrow keys move the choice); each card is named by its title. */}
      <SelectableCardGroup
        label={t('mode.title')}
        isLabelHidden
        orientation="vertical"
        value={mode}
        onChange={(v: string) => onChange(v as HearingMode, include8k)}
        controlClassName="hearing-modes"
      >
        {MODES.map((id) => (
          <SelectableCard
            key={id}
            value={id}
            label={t(`mode.${id}`)}
            padding={4}
            {...({ className: `hearing-mode ${mode === id ? 'is-selected' : ''}` } as object)}
          >
            <HStack gap={3} vAlign="start">
              <StepGlyph icon={MODE_ICON[id]} size="sm" />
              <VStack gap={1} className="hearing-grow">
                <Text type="label" weight="semibold" className="hearing-mode__title">
                  {t(`mode.${id}`)}
                </Text>
                <Text color="secondary" textWrap="pretty" display="block">
                  {t(`mode.${id}Desc`)}
                </Text>
              </VStack>
            </HStack>
          </SelectableCard>
        ))}
      </SelectableCardGroup>
      {mode === 'full' && (
        <CheckboxInput label={t('mode.high')} value={include8k} onChange={(checked: boolean) => onChange(mode, checked)} />
      )}
    </Screen>
  );
}
