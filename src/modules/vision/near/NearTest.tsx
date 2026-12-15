import { useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CircleAlert, CircleCheck, CreditCard, Earth, Glasses, Hand, Lightbulb, RotateCcw, Sun, TriangleAlert, UserRound } from 'lucide-react';
import { type Calibration, ESTIMATE, getCalibration } from '../../../core/calibration';
import { updatePerson } from '../../../core/store';
import type { ModuleProps, TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, Card, ChoiceGrid, Screen, StatusBadge } from '../../../ui';
import { Facts } from '../../../ui/Facts';
import { STROKE } from '../../../ui/icons';
import { useStepFocus } from '../../../ui/useStepFocus';
import { InkTheme } from '../../../ui/theme';
import { CalibrateScreen } from '../calibrate/CalibrateScreen';
import { AcuityScale } from '../components/AcuityScale';
import { ETest } from '../components/ETest';
import { Forearm, Readers } from '../components/Illustrations';
import { AdviceList, Disclaimer, IconSteps, Note, Verdict } from '../components/Parts';
import { Lead } from '../components/Say';
import { EPS, nPoint, nPointFontPx, r1 } from '../logic/acuity';
import { estimateReadingAdd, formatAdd } from '../logic/readingAdd';
import { encodeAcuity, type EyeAcuity } from '../logic/staircase';
import { triageNear } from '../logic/triage';
import { nearRows } from './format';
import '../vision.css';

/** Near test distance: 40 cm, the standard reading distance for near-acuity charts. */
const NEAR_MM = 400;
const START = 1;

type Step =
  | 'intro'
  | 'age'
  | 'glasses'
  | 'calibrate'
  | 'hold'
  | 'test'
  | 'read'
  | 'result'
  | 'readersIntro'
  | 'readersTest'
  | 'stopped';

export function buildNearResult(
  nv: EyeAcuity,
  age: number,
  glasses: boolean,
  cal: Calibration,
  readers?: EyeAcuity,
): TestResult {
  const calibrated = cal.method === 'card';
  const tri = triageNear({ nv, age, calibrated, glasses, readers });
  const metrics: TestResult['metrics'] = {
    nv: encodeAcuity(nv),
    add: tri.add,
    age: Math.round(age),
    gl: glasses ? 1 : 0,
    cal: calibrated ? 1 : 0,
  };
  if (readers) metrics.nr = encodeAcuity(readers);
  return {
    testId: 'near',
    status: tri.status,
    completedAt: Date.now(),
    summary: tri.summary,
    summaryParams: { n: nPoint(nv.logMAR), p: formatAdd(tri.add) },
    metrics,
    advice: tri.advice,
  };
}

const validAge = (n: number) => Number.isInteger(n) && n >= 5 && n <= 110;

const glyph = { size: 20, strokeWidth: STROKE, 'aria-hidden': true } as const;

/** Near vision self-test at 40 cm with ready-made readers estimate. */
export function NearTest({ person, onComplete, onExit }: ModuleProps) {
  const t = useT('near');
  const [step, setStep] = useState<Step>('intro');
  useStepFocus(step);
  const [cal, setCal] = useState<Calibration | null>(getCalibration);
  const [age, setAge] = useState<number | undefined>(person.age);
  const [ageInput, setAgeInput] = useState('');
  const [glasses, setGlasses] = useState(false);
  const [nv, setNv] = useState<EyeAcuity | null>(null);
  const [readers, setReaders] = useState<EyeAcuity | undefined>(undefined);
  const pxPerMm = (cal ?? ESTIMATE).pxPerMm;

  const afterIntro = () => setStep(age === undefined ? 'age' : 'glasses');
  const afterGlasses = (g: boolean) => {
    setGlasses(g);
    setStep(cal ? 'hold' : 'calibrate');
  };
  const restart = () => {
    setNv(null);
    setReaders(undefined);
    setStep('hold');
  };

  const sizeLabel = (l: number) => `N${nPoint(l)}`;
  const progressText = (size: string, n: number) => t('test.progress', { size, n });

  switch (step) {
    case 'intro':
      return (
        <Screen
          title={t('title')}
          onBack={onExit}
          footer={
            <Button block onClick={afterIntro}>
              {t('common:start')}
            </Button>
          }
        >
          <Lead hasOrb text={t('intro.lead')} speak={[t('intro.lead'), t('intro.impact'), t('intro.self')].join(' ')} />
          <Readers />
          <Callout icon={<Earth {...glyph} />}>
            <Text display="block" textWrap="pretty">
              {t('intro.impact')}
            </Text>
          </Callout>
          <IconSteps
            items={[
              { icon: UserRound, text: t('intro.self') },
              { icon: CreditCard, text: t('common:need.card') },
              { icon: Sun, text: t('common:need.light') },
            ]}
          />
        </Screen>
      );

    case 'age': {
      const n = Number(ageInput);
      const ok = ageInput !== '' && validAge(n);
      return (
        <Screen
          title={t('age.title')}
          onBack={() => setStep('intro')}
          footer={
            <Button
              block
              disabled={!ok}
              onClick={() => {
                setAge(n);
                // kept on the person so later tests do not ask again
                updatePerson({ age: n });
                setStep('glasses');
              }}
            >
              {t('common:next')}
            </Button>
          }
        >
          <Lead hasOrb text={t('age.lead')} />
          <label className="vision-field">
            <Text type="label" weight="semibold">
              {t('age.label')}
            </Text>
            <input
              className="vision-input"
              type="number"
              inputMode="numeric"
              min={5}
              max={110}
              value={ageInput}
              onChange={(e) => setAgeInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
              aria-invalid={ageInput !== '' && !ok}
              autoFocus
            />
          </label>
          {ageInput !== '' && !ok && (
            <p className="vision-error" role="alert">
              <CircleAlert size={18} strokeWidth={2} aria-hidden="true" />
              <span>{t('age.invalid')}</span>
            </p>
          )}
        </Screen>
      );
    }

    case 'glasses':
      return (
        <Screen title={t('glasses.title')} onBack={() => setStep(person.age === undefined ? 'age' : 'intro')}>
          <Lead hasOrb text={t('glasses.q')} />
          <Readers />
          <ChoiceGrid
            options={[
              { value: 'yes', label: t('common:yes') },
              { value: 'no', label: t('common:no') },
            ]}
            onChoose={(v) => afterGlasses(v === 'yes')}
          />
        </Screen>
      );

    case 'calibrate':
      return (
        <CalibrateScreen
          onDone={() => {
            setCal(getCalibration());
            setStep('hold');
          }}
          onCancel={() => setStep('glasses')}
        />
      );

    case 'hold':
      return (
        <Screen
          title={t('hold.title')}
          onBack={() => setStep('glasses')}
          footer={
            <Button block onClick={() => setStep('test')}>
              {t('common:start')}
            </Button>
          }
        >
          <Lead
            hasOrb
            text={t('hold.lead')}
            speak={[t('hold.lead'), glasses ? t('glasses.on') : '', t('hold.light'), t('hold.answer')].join(' ')}
          />
          <Forearm />
          <IconSteps
            items={[
              { icon: CreditCard, text: t('hold.card') },
              { icon: Lightbulb, text: t('hold.light') },
              { icon: Hand, text: t('hold.answer') },
            ]}
          />
          {glasses && (
            <Callout icon={<Glasses {...glyph} />}>
              <Text display="block" textWrap="pretty">
                {t('glasses.on')}
              </Text>
            </Callout>
          )}
          {cal?.method !== 'card' && (
            <Callout tone="monitor" icon={<TriangleAlert {...glyph} />}>
              <Text display="block" textWrap="pretty">
                {t('vision:intro.calEstimate')}
              </Text>
              <span className="vision-callout__action">
                <Button variant="secondary" size="md" onClick={() => setStep('calibrate')}>
                  {t('vision:intro.measure')}
                </Button>
              </span>
            </Callout>
          )}
        </Screen>
      );

    case 'test':
    case 'readersTest': {
      const isReaders = step === 'readersTest';
      const start = isReaders && nv ? Math.min(START, nv.logMAR) : START;
      return (
        <ETest
          key={step}
          title={isReaders ? t('res.withReaders') : t('test.title')}
          distanceMm={NEAR_MM}
          pxPerMm={pxPerMm}
          start={start}
          mode="self"
          sizeLabel={sizeLabel}
          progressText={progressText}
          hint={t('test.hint')}
          onDone={(r) => {
            if (isReaders) {
              setReaders(r);
              setStep('result');
            } else {
              setNv(r);
              setStep(r.worse ? 'result' : 'read');
            }
          }}
          onStop={() => setStep(isReaders && nv ? 'result' : 'stopped')}
        />
      );
    }

    case 'read': {
      if (!nv) return null;
      const n = nPoint(nv.logMAR);
      const fontPx = nPointFontPx(n, pxPerMm);
      const decide = (canRead: boolean) => {
        if (!canRead) {
          // Sanity check failed: report one line larger (conservative); if that was the largest line → "worse".
          setNv(
            nv.logMAR >= START - EPS
              ? { logMAR: START, worse: true, capped: false }
              : { logMAR: r1(nv.logMAR + 0.1), worse: false, capped: false },
          );
        }
        setStep('result');
      };
      return (
        <Screen title={t('read.title')}>
          <Lead text={t('read.lead')} />
          <div className="vision-readbox">
            <p style={{ fontSize: `${fontPx}px` }}>{t('read.sentence')}</p>
          </div>
          <Text type="supporting" color="secondary" hasTabularNumbers display="block" className="vision-tech">
            <bdi>N{n}</bdi>
          </Text>
          <ChoiceGrid
            columns={1}
            options={[
              { value: 'yes', label: t('read.yes') },
              { value: 'no', label: t('read.no') },
            ]}
            onChoose={(v) => decide(v === 'yes')}
          />
        </Screen>
      );
    }

    case 'readersIntro': {
      const add = nv && age !== undefined ? estimateReadingAdd(age, nv) : 0;
      const p = formatAdd(add);
      return (
        <Screen
          title={t('readers.title')}
          onBack={() => setStep('result')}
          footer={
            <Button block onClick={() => setStep('readersTest')}>
              {t('common:start')}
            </Button>
          }
        >
          <Lead hasOrb text={t('readers.lead', { p })} />
          <Readers label={p} />
          <Note icon={Glasses}>{t('readers.tip')}</Note>
        </Screen>
      );
    }

    case 'stopped': {
      const result: TestResult = {
        testId: 'near',
        status: 'inconclusive',
        completedAt: Date.now(),
        summary: 'result.inconclusive',
        metrics: age !== undefined ? { age, cal: cal?.method === 'card' ? 1 : 0 } : {},
        advice: ['advice.retry'],
      };
      return (
        <Screen
          title={t('vision:stopped.title')}
          onBack={onExit}
          footer={
            <>
              <Button block onClick={restart}>
                {t('common:retry')}
              </Button>
              <Button block variant="secondary" onClick={() => onComplete({ ...result, completedAt: Date.now() })}>
                {t('vision:stopped.save')}
              </Button>
            </>
          }
        >
          <Lead hasOrb text={t('vision:stopped.lead')} />
          <span className="vision-badge-row">
            <StatusBadge status="inconclusive" />
          </span>
        </Screen>
      );
    }

    case 'result': {
      if (!nv || age === undefined) return null;
      const result = buildNearResult(nv, age, glasses, cal ?? ESTIMATE, readers);
      const add = Number(result.metrics.add) || 0;
      return (
        <NearResultScreen
          result={result}
          onDone={() => onComplete(result)}
          onRetry={restart}
          onTryReaders={add > 0 && !readers ? () => setStep('readersIntro') : undefined}
        />
      );
    }
  }
}

function NearResultScreen({
  result,
  onDone,
  onRetry,
  onTryReaders,
}: {
  result: TestResult;
  onDone: () => void;
  onRetry: () => void;
  onTryReaders?: () => void;
}) {
  const t = useT('near');
  const summary = t(result.summary, result.summaryParams);
  const advice = (result.advice ?? []).map((a) => t(a));
  return (
    <Screen
      title={t('res.title')}
      footer={
        <>
          {onTryReaders && (
            <Button block variant="secondary" icon={<Glasses {...glyph} />} onClick={onTryReaders}>
              {t('res.tryReaders')}
            </Button>
          )}
          <Button block onClick={onDone}>
            {t('common:done')}
          </Button>
          <Button block variant="ghost" size="md" icon={<RotateCcw className="sk-flip" {...glyph} />} onClick={onRetry}>
            {t('common:retry')}
          </Button>
        </>
      }
    >
      <Verdict status={result.status} summary={summary} speak={[summary, ...advice].join(' ')} />
      <NearDetails result={result} hero />
      <AdviceList items={advice} />
      <Disclaimer />
    </Screen>
  );
}

/** The suggested reading-glasses power, set like a prescription: label, the big dioptre figure, one line. */
function LensFigure({ p }: { p: string }) {
  const t = useT('near');
  return (
    <Card tone="brand" className="vision-lens">
      <HStack gap={4} vAlign="center" wrap="wrap" className="vision-lens__row">
        <VStack gap={1} className="vision-lens__copy">
          <Text type="label" color="secondary" weight="semibold">
            {t('res.lens')}
          </Text>
          <Text type="display-1" color="accent" hasTabularNumbers display="block" className="vision-lens__value">
            <bdi>{p}</bdi>
            <span className="vision-lens__unit">D</span>
          </Text>
          <Text display="block" textWrap="pretty" className="vision-lens__text">
            {t('res.addLead', { p })}
          </Text>
        </VStack>
        <span className="vision-lens__art">
          <Readers label={p} />
        </span>
      </HStack>
    </Card>
  );
}

/**
 * Lens figure + scale + facts (also the module's ResultView). `hero` sets the lens figure on the ink surface
 * (the result screen); as a ResultView it stays on the page's own surface and renders no outer card.
 */
export function NearDetails({ result, hero }: { result: TestResult; hero?: boolean }) {
  const t = useT('near');
  const data = nearRows(result.metrics, t);
  if (!data) return null;
  const add = data.add ?? 0;
  const p = formatAdd(add);
  const showLens = add > 0 && result.status !== 'inconclusive';
  const body = (
    <VStack gap={4} className="vision-report__body">
      <Heading level={2} className="vision-section">
        {t('res.scale')}
      </Heading>
      <AcuityScale kind="near" rows={data.rows} />
      <Facts className="vision-facts">
        {data.facts.map((f) => (
          <MetadataListItem key={f.k} label={f.k}>
            <bdi>{f.v}</bdi>
          </MetadataListItem>
        ))}
      </Facts>
    </VStack>
  );
  return (
    <>
      {showLens && (hero ? <InkTheme>{<LensFigure p={p} />}</InkTheme> : <LensFigure p={p} />)}
      {data.add === 0 && result.status === 'pass' && (
        <Callout tone="pass" icon={<CircleCheck {...glyph} />}>
          <Text display="block">{t('res.noAdd')}</Text>
        </Callout>
      )}
      {hero ? <Card className="vision-report">{body}</Card> : body}
    </>
  );
}
