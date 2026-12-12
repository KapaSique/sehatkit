import type { TestResult } from '../../../core/types';
import { useFormatNumber, useT } from '../../../i18n';
import { Button, Callout, Card, Screen, StatusBadge } from '../../../ui';
import { Audiogram } from '../components/Audiogram';
import { QuickGrid } from '../components/QuickGrid';
import { Say } from '../components/Say';
import { classifyNoise } from '../logic/noise';
import type { HearingOutcome, HearingTriage } from '../logic/triage';

export interface FinalResult {
  outcome: HearingOutcome;
  result: TestResult;
  triage: HearingTriage;
}

/** The module's own result screen: status, plain-language summary, chart, details, advice, then save. */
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
  const { outcome, result, triage } = final;
  const summary = t(result.summary);
  const advice = (result.advice ?? []).map((k) => t(k));
  const offerFull =
    outcome.mode === 'quick' && (result.status === 'monitor' || result.status === 'refer');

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
      <Card tone={result.status} className="hearing-result">
        <StatusBadge status={result.status} />
        <Say text={summary} speech={[summary, ...advice].join(' ')} />
      </Card>

      {outcome.mode === 'full' && outcome.full && <Audiogram R={outcome.full.R} L={outcome.full.L} />}
      {outcome.mode === 'quick' && outcome.quick && <QuickGrid R={outcome.quick.R} L={outcome.quick.L} />}

      {outcome.mode !== 'nosound' && (
        <dl className="hearing-details">
          {triage.ptaR != null && triage.ptaL != null && (
            <>
              <dt>{t('result.avg')}</dt>
              <dd>{t('result.avgShort', { r: fmt(triage.ptaR), l: fmt(triage.ptaL) })}</dd>
            </>
          )}
          {triage.grade && (
            <>
              <dt>{t('result.gradeLabel')}</dt>
              <dd>{t(`grade.${triage.grade.unilateral ? 'unilateral' : triage.grade.grade}`)}</dd>
            </>
          )}
          {triage.asymmetry && (
            <>
              <dt>{t('result.diff')}</dt>
              <dd>{t('result.dB', { n: fmt(triage.asymmetry.maxDiff) })}</dd>
            </>
          )}
          <dt>{t('result.reliability')}</dt>
          <dd>
            {t(`rel.${triage.reliability.level}`)} ·{' '}
            {t('result.falseTaps', { n: outcome.stats.catchFalseAlarms, total: outcome.stats.catchTrials })}
          </dd>
          {outcome.noiseSpl != null && (
            <>
              <dt>{t('result.room')}</dt>
              <dd>{t(`room.${classifyNoise(outcome.noiseSpl)}`)}</dd>
            </>
          )}
        </dl>
      )}

      {advice.length > 0 && (
        <div>
          <h2 className="hearing-h2">{t('result.adviceTitle')}</h2>
          <ul className="hearing-advice">
            {advice.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      <Callout icon="ℹ️">{t('result.estimated')}</Callout>
    </Screen>
  );
}
