import { Card as AxCard } from '@astryxdesign/core/Card';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  BellRing,
  CalendarClock,
  ChartSpline,
  Droplets,
  Ear as EarIcon,
  Headphones,
  Info,
  MessagesSquare,
  Orbit,
  RotateCcw,
  Siren,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import type { TestResult } from '../../../core/types';
import { useFormatNumber, useT } from '../../../i18n';
import { Button, Callout, Card, Screen, StatusBadge } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { Audiogram } from '../components/Audiogram';
import { BandBar } from '../components/BandBar';
import { EarSymbol } from '../components/marks';
import { QuickGrid } from '../components/QuickGrid';
import { Say } from '../components/Say';
import type { Ear } from '../logic/constants';
import { whoGrade } from '../logic/grading';
import { classifyNoise } from '../logic/noise';
import type { HearingOutcome, HearingTriage } from '../logic/triage';

export interface FinalResult {
  outcome: HearingOutcome;
  result: TestResult;
  triage: HearingTriage;
}

/** One line drawing per advice, so the list scans without numbers. */
const ADVICE_ICON: Record<string, LucideIcon> = {
  'adv.sudden': Siren,
  'adv.earInfection': Droplets,
  'adv.tinnitus': BellRing,
  'adv.dizzy': Orbit,
  'adv.seeWorker': Stethoscope,
  'adv.hearingAids': EarIcon,
  'adv.communication': MessagesSquare,
  'adv.fullCheck': ChartSpline,
  'adv.retest': RotateCcw,
  'adv.safeListening': Headphones,
  'adv.recheck': CalendarClock,
  'adv.estimate': Info,
};

/** "{n} dB" in the current language, split around the number so the number can be set large and the unit muted. */
function splitAround(text: string, value: string): [string, string] | null {
  const at = text.indexOf(value);
  return at < 0 ? null : [text.slice(0, at), text.slice(at + value.length)];
}

/**
 * The module's own result screen, laid out like a short clinical report: the verdict (status stamp + what to do,
 * read aloud), one number per ear with its band in plain words and the WHO scale, the chart one tap down, the
 * details, what to do, then the calibration note. Save is the one primary action, in the footer.
 */
export function ResultScreen({
  final,
  onSave,
  onFullCheck,
  onAgain,
}: {
  final: FinalResult;
  onSave: () => void;
  onFullCheck: () => void;
  onAgain: () => void;
}) {
  const t = useT('hearing');
  const fmt = useFormatNumber();
  const avgId = useId();
  const adviceId = useId();
  const { outcome, result, triage } = final;
  const summary = t(result.summary);
  const adviceKeys = result.advice ?? [];
  const advice = adviceKeys.map((k) => t(k));
  const offerFull =
    outcome.mode === 'quick' && (result.status === 'monitor' || result.status === 'refer');
  const pta: Record<Ear, number | null | undefined> = { L: triage.ptaL, R: triage.ptaR };

  return (
    <Screen
      title={t('result.title')}
      footer={
        <>
          <Button block onClick={onSave}>
            {t('result.save')}
          </Button>
          {offerFull && (
            <Button block variant="secondary" onClick={onFullCheck}>
              {t('result.full')}
            </Button>
          )}
          <Button block variant="ghost" size="md" onClick={onAgain}>
            {t('result.again')}
          </Button>
        </>
      }
    >
      {/* Verdict first. The status is shown once, as the stamp. */}
      <Card className="hearing-result">
        <VStack gap={3}>
          <HStack>
            <StatusBadge status={result.status} />
          </HStack>
          <Say text={summary} speech={[summary, ...advice].join(' ')} lead />
        </VStack>
      </Card>

      {pta.R != null && pta.L != null && (
        <section className="hearing-section" aria-labelledby={avgId}>
          <Heading level={2} className="hearing-subhead" {...({ id: avgId } as object)}>
            {t('result.avg')}
          </Heading>
          {/* Physical order: left ear on the left, like the rest of the test. */}
          <div className="hearing-figures" dir="ltr">
            {(['L', 'R'] as const).map((ear) => {
              const n = fmt(pta[ear] as number);
              const full = t('result.dB', { n });
              const parts = splitAround(full, n);
              return (
                <AxCard key={ear} padding={4} {...({ className: 'hearing-figure' } as object)}>
                  <VStack gap={2}>
                    <HStack gap={1.5} vAlign="center">
                      <EarSymbol ear={ear} size={14} />
                      <Text type="supporting" weight="semibold" className={`hearing-figure__ear hearing-figure__ear--${ear}`}>
                        {t(`test.ear.${ear}`)}
                      </Text>
                    </HStack>
                    <Text as="p" type="display-2" hasTabularNumbers className="hearing-figure__value">
                      {parts ? (
                        <>
                          {parts[0] && <span className="hearing-figure__unit">{parts[0]}</span>}
                          {n}
                          {parts[1] && <span className="hearing-figure__unit">{parts[1]}</span>}
                        </>
                      ) : (
                        full
                      )}
                    </Text>
                    <Text weight="semibold" textWrap="pretty" display="block" className="hearing-figure__band">
                      {t(`grade.${whoGrade(pta[ear] as number)}`)}
                    </Text>
                  </VStack>
                </AxCard>
              );
            })}
          </div>
          <BandBar L={pta.L} R={pta.R} />
        </section>
      )}

      {outcome.mode === 'full' && outcome.full && (
        // The chart sits one tap down; the numbers above carry the result.
        <AxCard padding={4} {...({ className: 'hearing-chartcard' } as object)}>
          <Collapsible
            defaultIsOpen={false}
            trigger={
              <HStack gap={2} vAlign="center">
                <ChartSpline size={20} strokeWidth={STROKE} aria-hidden="true" />
                <Text type="label" weight="semibold" className="hearing-chartcard__title">
                  {t('result.audiogram')}
                </Text>
              </HStack>
            }
          >
            <Audiogram R={outcome.full.R} L={outcome.full.L} />
          </Collapsible>
        </AxCard>
      )}
      {outcome.mode === 'quick' && outcome.quick && (
        <AxCard padding={4} {...({ className: 'hearing-chartcard' } as object)}>
          <QuickGrid R={outcome.quick.R} L={outcome.quick.L} />
        </AxCard>
      )}

      {outcome.mode !== 'nosound' && (
        <MetadataList className="hearing-details" label={{ position: 'start', width: '46%' }}>
          {triage.grade && (
            <MetadataListItem label={t('result.gradeLabel')}>
              <Text weight="semibold">{t(`grade.${triage.grade.unilateral ? 'unilateral' : triage.grade.grade}`)}</Text>
            </MetadataListItem>
          )}
          {triage.asymmetry && (
            <MetadataListItem label={t('result.diff')}>
              <Text weight="semibold" hasTabularNumbers>
                {t('result.dB', { n: fmt(triage.asymmetry.maxDiff) })}
              </Text>
            </MetadataListItem>
          )}
          <MetadataListItem label={t('result.reliability')}>
            <VStack gap={0.5}>
              <Text weight="semibold">{t(`rel.${triage.reliability.level}`)}</Text>
              <Text type="supporting" color="secondary" hasTabularNumbers textWrap="pretty">
                {t('result.falseTaps', { n: outcome.stats.catchFalseAlarms, total: outcome.stats.catchTrials })}
              </Text>
            </VStack>
          </MetadataListItem>
          {outcome.noiseSpl != null && (
            <MetadataListItem label={t('result.room')}>
              <Text weight="semibold">{t(`room.${classifyNoise(outcome.noiseSpl)}`)}</Text>
            </MetadataListItem>
          )}
        </MetadataList>
      )}

      {advice.length > 0 && (
        <section className="hearing-section" aria-labelledby={adviceId}>
          <Heading level={2} className="hearing-subhead" {...({ id: adviceId } as object)}>
            {t('result.adviceTitle')}
          </Heading>
          <List edge="flush" hasDividers>
            {adviceKeys.map((key, i) => {
              const Icon = ADVICE_ICON[key] ?? Info;
              return (
                <ListItem
                  key={key}
                  align="first-line"
                  startContent={<Icon className="hearing-advice__icon" size={20} strokeWidth={STROKE} aria-hidden="true" />}
                  label={
                    <Text textWrap="pretty" display="block">
                      {advice[i]}
                    </Text>
                  }
                />
              );
            })}
          </List>
        </section>
      )}

      <Callout icon={<Info size={20} strokeWidth={STROKE} aria-hidden="true" />}>{t('result.estimated')}</Callout>
    </Screen>
  );
}
