import { useCallback, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  CircleAlert,
  CircleCheck,
  Circle,
  EyeOff,
  Eye,
  FileText,
  Glasses,
  Hand,
  Lightbulb,
  MessageCircleOff,
  PenLine,
  RotateCcw,
  Ruler,
  Smartphone,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { type Calibration, ESTIMATE, getCalibration } from '../../../core/calibration';
import { updatePerson } from '../../../core/store';
import type { ModuleProps, TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, Card, ChoiceGrid, Screen, StatusBadge } from '../../../ui';
import { Facts } from '../../../ui/Facts';
import { STROKE } from '../../../ui/icons';
import { wholeNumber } from '../../../ui/text';
import { useStepFocus } from '../../../ui/useStepFocus';
import { CalibrateScreen } from '../calibrate/CalibrateScreen';
import { AcuityScale } from '../components/AcuityScale';
import { ETest } from '../components/ETest';
import { CoverEye, DistancePicture, Pinhole, Pointing } from '../components/Illustrations';
import { AdviceList, Disclaimer, IconSteps, Note, Verdict } from '../components/Parts';
import { Lead } from '../components/Say';
import { snellen } from '../logic/acuity';
import type { EyeAcuity } from '../logic/staircase';
import {
  CLOSER_DISTANCE_M,
  closerStart,
  combineCloser,
  needsCloserRetest,
  needsPinhole,
} from '../logic/triage';
import { distanceRows } from './format';
import { buildDistanceResult, dangerSignResult, type EyeSide, type PerEye } from './result';
import '../vision.css';

const EYES: EyeSide[] = ['right', 'left'];

type Step =
  | { k: 'intro' }
  /** Warning signs: a "yes" ends in an urgent referral instead of the test. */
  | { k: 'danger' }
  | { k: 'dangerResult' }
  | { k: 'age' }
  | { k: 'calibrate' }
  | { k: 'distance' }
  | { k: 'howto' }
  | { k: 'cover'; eye: EyeSide; pinhole: boolean }
  | { k: 'test'; eye: EyeSide; pinhole: boolean; closer?: EyeAcuity }
  /** Failed the largest letter, which was smaller than 6/60: offer a re-test at 1 m. */
  | { k: 'closer'; eye: EyeSide; r: EyeAcuity }
  | { k: 'pinholeOffer'; eye: EyeSide }
  | { k: 'result' }
  | { k: 'stopped' };

/** Tumbling-E testing works from about 3 years of age. */
const validAge = (n: number) => Number.isInteger(n) && n >= 3 && n <= 110;

const glyph = { size: 20, strokeWidth: STROKE, 'aria-hidden': true } as const;

/** Distance visual acuity with a helper: tumbling E at 2 or 3 m, right eye then left, optional pinhole. */
export function DistanceTest({ person, onComplete, onExit }: ModuleProps) {
  const t = useT('vision');
  const [step, setStep] = useState<Step>({ k: 'intro' });
  useStepFocus([step.k, 'eye' in step && step.eye, 'pinhole' in step && step.pinhole].join('-'));
  const [cal, setCal] = useState<Calibration | null>(getCalibration);
  const [distanceM, setDistanceM] = useState(2);
  const [eyes, setEyes] = useState<PerEye>({});
  const [pinhole, setPinhole] = useState<PerEye>({});
  const [closerUsed, setCloserUsed] = useState(false);
  // Children under 6 have a stricter pass line (6/9): ask instead of silently using the adult rule.
  const [age, setAge] = useState<number | undefined>(person.age);
  const [ageInput, setAgeInput] = useState('');
  const [dangerAsked, setDangerAsked] = useState(false);
  /** What is still to be asked or measured before the test. The arguments are values set in this very event. */
  const nextSetup = (now: { asked?: boolean; age?: number; cal?: Calibration | null } = {}): Step => {
    if (!(now.asked ?? dangerAsked)) return { k: 'danger' };
    if ((now.age ?? age) === undefined) return { k: 'age' };
    return (now.cal ?? cal) ? { k: 'distance' } : { k: 'calibrate' };
  };

  const eyeName = (e: EyeSide) => t(`eye.${e}`);
  const pxPerMm = (cal ?? ESTIMATE).pxPerMm;

  /** Next eye (after `after`) that should be offered the pinhole test, given final open-eye results. */
  const nextPinhole = useCallback(
    (res: PerEye, after?: EyeSide): Step => {
      const from = after ? EYES.indexOf(after) + 1 : 0;
      const eye = EYES.slice(from).find((e) => res[e] && needsPinhole(res[e]!));
      return eye ? { k: 'pinholeOffer', eye } : { k: 'result' };
    },
    [],
  );

  /** Store an open-eye result and move on (left eye, then pinhole offers, then the result). */
  const acceptEye = (eye: EyeSide, r: EyeAcuity) => {
    const res = { ...eyes, [eye]: r };
    setEyes(res);
    setStep(eye === 'right' ? { k: 'cover', eye: 'left', pinhole: false } : nextPinhole(res));
  };

  /** `atDistance` is set when `r` comes from the 1 m re-test of an eye that failed at the full distance. */
  const onEyeDone = (eye: EyeSide, isPinhole: boolean, r: EyeAcuity, atDistance?: EyeAcuity) => {
    if (isPinhole) {
      setPinhole((p) => ({ ...p, [eye]: r }));
      setStep(nextPinhole(eyes, eye));
    } else if (atDistance) {
      setCloserUsed(true);
      acceptEye(eye, combineCloser(atDistance, r));
    } else if (needsCloserRetest(r, distanceM)) {
      setStep({ k: 'closer', eye, r });
    } else {
      acceptEye(eye, r);
    }
  };

  const restart = () => {
    setEyes({});
    setPinhole({});
    setCloserUsed(false);
    setStep({ k: 'distance' });
  };

  switch (step.k) {
    case 'intro': {
      const isCard = cal?.method === 'card';
      return (
        <Screen
          title={t('title')}
          onBack={onExit}
          footer={
            <Button block onClick={() => setStep(nextSetup())}>
              {t('common:start')}
            </Button>
          }
        >
          <Lead
            hasOrb
            text={t('intro.lead')}
            speak={[t('intro.lead'), t('intro.helper'), t('intro.point'), t('intro.glasses')].join(' ')}
          />
          <Pointing />
          <IconSteps
            items={[
              { icon: Users, text: t('intro.helper') },
              { icon: Hand, text: t('intro.point') },
              { icon: Glasses, text: t('intro.glasses') },
            ]}
          />
          {cal && (
            <Callout tone={isCard ? 'pass' : 'monitor'} icon={isCard ? <CircleCheck {...glyph} /> : <TriangleAlert {...glyph} />}>
              <Text display="block" textWrap="pretty">
                {t(isCard ? 'intro.calCard' : 'intro.calEstimate')}
              </Text>
              <span className="vision-callout__action">
                <Button variant="secondary" size="md" onClick={() => setStep({ k: 'calibrate' })}>
                  {t(isCard ? 'intro.measureAgain' : 'intro.measure')}
                </Button>
              </span>
            </Callout>
          )}
        </Screen>
      );
    }

    case 'danger':
      return (
        <Screen title={t('danger.title')} onBack={() => setStep({ k: 'intro' })}>
          <Lead hasOrb text={t('danger.q')} />
          <ChoiceGrid
            options={[
              { value: 'yes', label: t('common:yes') },
              { value: 'no', label: t('common:no') },
            ]}
            onChoose={(v) => {
              const isDanger = v === 'yes';
              setDangerAsked(!isDanger);
              setStep(isDanger ? { k: 'dangerResult' } : nextSetup({ asked: true }));
            }}
          />
        </Screen>
      );

    case 'dangerResult': {
      const result = dangerSignResult();
      return (
        <DistanceResultScreen result={result} onDone={() => onComplete(result)} onBack={() => setStep({ k: 'danger' })} />
      );
    }

    case 'age': {
      const n = Number(ageInput);
      const ok = ageInput !== '' && validAge(n);
      return (
        <Screen
          title={t('age.title')}
          onBack={() => setStep({ k: 'danger' })}
          footer={
            <Button
              block
              disabled={!ok}
              onClick={() => {
                setAge(n);
                // kept on the person so later tests do not ask again
                updatePerson({ age: n });
                setStep(nextSetup({ age: n }));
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
              min={3}
              max={110}
              value={ageInput}
              onChange={(e) => setAgeInput(wholeNumber(e.target.value))}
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

    case 'calibrate':
      return (
        <CalibrateScreen
          onDone={() => {
            const measured = getCalibration();
            setCal(measured);
            // measured from the first screen: the questions are still to come
            setStep(nextSetup({ cal: measured }));
          }}
          onCancel={() => setStep({ k: 'intro' })}
        />
      );

    case 'distance':
      return (
        <Screen
          title={t('dist.title')}
          onBack={() => setStep({ k: 'intro' })}
          footer={
            <Button block onClick={() => setStep({ k: 'howto' })}>
              {t('common:next')}
            </Button>
          }
        >
          <Lead
            hasOrb
            text={t('dist.lead')}
            speak={[t('dist.lead'), t(`dist.${distanceM}hint`), t('dist.tip')].join(' ')}
          />
          <DistancePicture metres={distanceM} />
          <div className="vision-options" role="radiogroup" aria-label={t('dist.title')}>
            {[2, 3].map((m) => {
              const on = distanceM === m;
              const Mark = on ? CircleCheck : Circle;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`vision-option ${on ? 'vision-option--on' : ''}`}
                  onClick={() => setDistanceM(m)}
                >
                  <Mark className="vision-option__mark" size={24} strokeWidth={on ? 2.25 : STROKE} aria-hidden="true" />
                  <span className="vision-option__body">
                    <Text type="large" weight="semibold" display="block" className="vision-option__title">
                      {t(`dist.${m}`)}
                    </Text>
                    <Text type="supporting" color="secondary" display="block" textWrap="pretty" className="vision-option__hint">
                      {t(`dist.${m}hint`)}
                    </Text>
                  </span>
                </button>
              );
            })}
          </div>
          <Callout tone="monitor" icon={<Ruler {...glyph} />}>
            <Text display="block" textWrap="pretty">
              {t('dist.tip')}
            </Text>
          </Callout>
          <Note icon={Lightbulb}>{t('dist.light')}</Note>
        </Screen>
      );

    case 'howto':
      return (
        <Screen
          title={t('howto.title')}
          onBack={() => setStep({ k: 'distance' })}
          footer={
            <Button block onClick={() => setStep({ k: 'cover', eye: 'right', pinhole: false })}>
              {t('common:next')}
            </Button>
          }
        >
          <Lead
            hasOrb
            text={t('howto.person')}
            speak={[t('howto.person'), t('howto.helper'), t('howto.cantSee'), t('howto.noHelp')].join(' ')}
          />
          <Pointing />
          <IconSteps
            items={[
              { icon: Smartphone, text: t('howto.helper') },
              { icon: EyeOff, text: t('howto.cantSee') },
              { icon: MessageCircleOff, text: t('howto.noHelp') },
            ]}
          />
        </Screen>
      );

    case 'cover': {
      const other: EyeSide = step.eye === 'right' ? 'left' : 'right';
      const text = t(step.pinhole ? `pin.cover.${step.eye}` : `cover.${step.eye}`);
      return (
        <Screen
          title={eyeName(step.eye)}
          onBack={() =>
            setStep(
              step.pinhole
                ? { k: 'pinholeOffer', eye: step.eye }
                : step.eye === 'right'
                  ? { k: 'howto' }
                  : { k: 'cover', eye: 'right', pinhole: false },
            )
          }
          footer={
            <Button block onClick={() => setStep({ k: 'test', eye: step.eye, pinhole: step.pinhole })}>
              {t('common:start')}
            </Button>
          }
        >
          <Lead hasOrb text={text} />
          {closerUsed && (
            <Callout tone="monitor" icon={<Ruler {...glyph} />}>
              <Text display="block" textWrap="pretty">
                {t('closer.back', { m: distanceM })}
              </Text>
            </Callout>
          )}
          <CoverEye covered={other} />
          {step.pinhole && <Pinhole />}
          <Note icon={Hand}>{t('cover.tip')}</Note>
        </Screen>
      );
    }

    case 'test': {
      const { eye, pinhole: isPinhole, closer } = step;
      const base = eyes[eye];
      const start = closer
        ? closerStart(closer.logMAR, distanceM)
        : isPinhole && base
          ? Math.min(1, base.logMAR)
          : 1;
      const title = closer
        ? `${eyeName(eye)} · ${t('closer.short')}`
        : isPinhole
          ? `${eyeName(eye)} · ${t('pin.short')}`
          : eyeName(eye);
      return (
        <ETest
          key={`${eye}-${isPinhole}-${closer ? 'c' : ''}`}
          title={title}
          distanceMm={(closer ? CLOSER_DISTANCE_M : distanceM) * 1000}
          pxPerMm={pxPerMm}
          start={start}
          mode="helper"
          sizeLabel={(l) => snellen(l)}
          progressText={(size, n) => t('test.progress', { eye: title, size, n })}
          hint={t('test.hint')}
          onDone={(r) => onEyeDone(eye, isPinhole, r, closer)}
          onStop={() => setStep({ k: 'stopped' })}
        />
      );
    }

    case 'closer':
      return (
        <Screen
          title={t('closer.title')}
          onBack={() => setStep({ k: 'cover', eye: step.eye, pinhole: false })}
          footer={
            <>
              <Button block onClick={() => setStep({ k: 'test', eye: step.eye, pinhole: false, closer: step.r })}>
                {t('closer.start')}
              </Button>
              <Button
                block
                variant="ghost"
                size="md"
                // keep the full-distance result ("worse than the largest letter shown")
                onClick={() => acceptEye(step.eye, step.r)}
              >
                {t('common:skip')}
              </Button>
            </>
          }
        >
          <Lead hasOrb text={t('closer.lead')} speak={[t('closer.lead'), t('closer.how')].join(' ')} />
          <DistancePicture metres={CLOSER_DISTANCE_M} />
          <Note icon={Ruler}>{t('closer.how')}</Note>
        </Screen>
      );

    case 'pinholeOffer':
      return (
        <Screen
          title={t('pin.title')}
          onBack={() => setStep({ k: 'result' })}
          footer={
            <>
              <Button block onClick={() => setStep({ k: 'cover', eye: step.eye, pinhole: true })}>
                {t('pin.start')}
              </Button>
              <Button block variant="ghost" size="md" onClick={() => setStep(nextPinhole(eyes, step.eye))}>
                {t('common:skip')}
              </Button>
            </>
          }
        >
          <Lead
            hasOrb
            text={t(`pin.lead.${step.eye}`)}
            speak={[t(`pin.lead.${step.eye}`), t('pin.step1'), t('pin.step2'), t('pin.step3')].join(' ')}
          />
          <Pinhole />
          <IconSteps
            items={[
              { icon: FileText, text: t('pin.step1') },
              { icon: PenLine, text: t('pin.step2') },
              { icon: Eye, text: t('pin.step3') },
            ]}
          />
        </Screen>
      );

    case 'stopped': {
      const save = () =>
        onComplete({
          testId: 'vision',
          status: 'inconclusive',
          completedAt: Date.now(),
          summary: 'result.inconclusive',
          metrics: { d: distanceM, cal: cal?.method === 'card' ? 1 : 0 },
          advice: ['advice.retry'],
        });
      return (
        <Screen
          title={t('stopped.title')}
          onBack={onExit}
          footer={
            <>
              <Button block onClick={restart}>
                {t('common:retry')}
              </Button>
              <Button block variant="secondary" onClick={save}>
                {t('stopped.save')}
              </Button>
            </>
          }
        >
          <Lead hasOrb text={t('stopped.lead')} />
          <span className="vision-badge-row">
            <StatusBadge status="inconclusive" />
          </span>
        </Screen>
      );
    }

    case 'result': {
      if (!eyes.right || !eyes.left) {
        return null;
      }
      const result = buildDistanceResult(
        { right: eyes.right, left: eyes.left },
        pinhole,
        distanceM,
        cal ?? ESTIMATE,
        age,
        closerUsed,
      );
      return <DistanceResultScreen result={result} onDone={() => onComplete(result)} onRetry={restart} />;
    }
  }
}

function DistanceResultScreen({
  result,
  onDone,
  onRetry,
  onBack,
}: {
  result: TestResult;
  onDone: () => void;
  onRetry?: () => void;
  onBack?: () => void;
}) {
  const t = useT('vision');
  const summary = t(result.summary, result.summaryParams);
  const advice = (result.advice ?? []).map((a) => t(a));
  return (
    <Screen
      title={t('res.title')}
      onBack={onBack}
      footer={
        <>
          <Button block onClick={onDone}>
            {t('common:done')}
          </Button>
          {onRetry && (
            <Button block variant="ghost" size="md" icon={<RotateCcw className="sk-flip" {...glyph} />} onClick={onRetry}>
              {t('common:retry')}
            </Button>
          )}
        </>
      }
    >
      <Verdict status={result.status} summary={summary} speak={[summary, ...advice].join(' ')} />
      {!result.metrics.ds && (
        <Card className="vision-report">
          <DistanceScale result={result} />
        </Card>
      )}
      <AdviceList items={advice} />
      <Disclaimer />
    </Screen>
  );
}

/**
 * Per-eye figures, scale and facts for a finished distance result (also the module's ResultView). Renders
 * no card of its own, so it sits inside whatever container shows it.
 */
export function DistanceScale({ result }: { result: TestResult }) {
  const t = useT('vision');
  const rows = distanceRows(result.metrics, t);
  if (!rows) return null;
  return (
    <VStack gap={4} className="vision-report__body">
      <Heading level={2} className="vision-section">
        {t('scale.title')}
      </Heading>
      <AcuityScale kind="distance" rows={rows.rows} />
      <Facts className="vision-facts">
        {rows.facts.map((f) => (
          <MetadataListItem key={f.k} label={f.k}>
            <bdi>{f.v}</bdi>
          </MetadataListItem>
        ))}
      </Facts>
    </VStack>
  );
}
