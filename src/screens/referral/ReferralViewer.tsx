import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight, CalendarDays, Info, QrCode, Unlink, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EXAMPLE, navigate } from '../../core/router';
import { useSettings } from '../../core/settings';
import { newPerson, saveResult, startScreening } from '../../core/store';
import { useT } from '../../i18n';
import { getModule, MODULES } from '../../modules/registry';
import { Callout, Screen } from '../../ui';
import { STROKE } from '../../ui/icons';
import { OverallBanner, PersonLine } from '../Results';
import { formatDate, personParts, useLang } from '../format';
import { overallVerdict } from '../triage';
import { decodeReferral } from './codec';
import { ExampleNote } from './ExampleNote';
import { ReferralRows } from './ReferralRows';
import { SAMPLE } from './sample';
import '../results.css';

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

/**
 * Read-only view of a scanned referral (#/r/<payload>). Works on a phone that has never used SehatKit:
 * no onboarding, nothing stored unless a health worker chooses "Add to my register".
 * #/r/example is the sample result: the same view with a made-up person, marked as such and never stored.
 */
export function ReferralViewer({ payload }: { payload?: string }) {
  const t = useT();
  const lang = useLang();
  const { settings } = useSettings();
  const data = useMemo(() => (payload === EXAMPLE ? SAMPLE : decodeReferral(payload)), [payload]);
  const [saved, setSaved] = useState(false);

  if (!data) {
    return (
      <Screen title={t('viewer.title')}>
        <VStack gap={2} hAlign="center" className="sk-void">
          <span className="sk-glyph" aria-hidden="true">
            <Unlink size={26} strokeWidth={STROKE} />
          </span>
          <Heading level={2} textWrap="balance">
            {t('viewer.invalid')}
          </Heading>
          <Text color="secondary" textWrap="pretty">
            {t('viewer.invalidHint')}
          </Text>
        </VStack>
        <Button label={t('viewer.open')} variant="primary" size="lg" width="100%" endContent={<ArrowRight className="sk-flip" {...glyph} />} onClick={() => navigate('/')} />
      </Screen>
    );
  }

  const verdict = overallVerdict(data.results, MODULES.length);
  const parts = personParts(data, t);
  const attention = data.results
    .filter((r) => r.status !== 'pass')
    .map((r) => {
      const m = getModule(r.testId);
      return { id: r.testId, title: m ? t(`${m.ns}:${m.title}`) : r.testId, status: r.status };
    });

  /** Community health worker: copy this referral into the local register to follow the person up. */
  const addToRegister = () => {
    startScreening(newPerson({ name: data.name, age: data.age, sex: data.sex, place: data.place }));
    for (const r of data.results) {
      saveResult({
        testId: r.testId,
        status: r.status,
        completedAt: data.date,
        summary: r.summary ?? `common:status.${r.status}`,
        summaryParams: r.summaryParams,
        metrics: r.metrics,
      });
    }
    setSaved(true);
    navigate('/results');
  };

  return (
    <Screen
      title={t(data.example ? 'sample.title' : 'viewer.title')}
      back={data.example ? '/' : undefined}
      footer={
        data.example && (
          <Button label={t('results.card')} variant="primary" size="lg" width="100%" icon={<QrCode {...glyph} />} onClick={() => navigate(`/card/${EXAMPLE}`)} />
        )
      }
    >
      {data.example && <ExampleNote />}

      <PersonLine
        name={data.name}
        parts={parts.length ? parts : [t('card.someone')]}
        meta={
          <HStack gap={1} vAlign="center" className="sk-meta">
            <CalendarDays size={15} strokeWidth={STROKE} aria-hidden="true" />
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {t('viewer.from', { date: formatDate(data.date, lang) })}
            </Text>
          </HStack>
        }
      />

      {verdict ? <OverallBanner verdict={verdict} done={data.results.length} attention={attention} /> : <Callout>{t('viewer.empty')}</Callout>}

      {data.results.length > 0 && (
        <VStack as="section" gap={3} {...({ 'aria-labelledby': 'viewer-res' } as object)}>
          <Heading level={2} className="sk-sechead" {...({ id: 'viewer-res' } as object)}>
            {t('results.each')}
          </Heading>
          <Card padding={0}>
            <ReferralRows results={data.results} inset />
          </Card>
        </VStack>
      )}

      <Callout icon={<Info size={20} strokeWidth={STROKE} />}>
        <Text color="secondary" textWrap="pretty">
          {t('viewer.note')}
        </Text>
      </Callout>

      <VStack gap={2}>
        {settings.chw && settings.onboarded && !data.example && (
          <Button label={t('viewer.save')} variant="primary" size="lg" width="100%" isDisabled={saved} icon={<Users {...glyph} />} onClick={addToRegister} />
        )}
        <Button label={t('viewer.open')} variant="secondary" size="lg" width="100%" endContent={<ArrowRight className="sk-flip" {...glyph} />} onClick={() => navigate('/')} />
      </VStack>
    </Screen>
  );
}
