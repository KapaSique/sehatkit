import { useCallback, useState } from 'react';
import { type Calibration, ESTIMATE, getCalibration } from '../../../core/calibration';
import { updatePerson } from '../../../core/store';
import type { ModuleProps, TestResult } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, Card, Screen, StatusBadge, Steps } from '../../../ui';
import { CalibrateScreen } from '../calibrate/CalibrateScreen';
import { AcuityScale } from '../components/AcuityScale';
import { ETest } from '../components/ETest';
import { CoverEye, DistancePicture, Pinhole, Pointing } from '../components/Illustrations';
import { Lead, Say } from '../components/Say';
import { r1, snellen } from '../logic/acuity';
import { encodeAcuity, type EyeAcuity } from '../logic/staircase';
import {
  CLOSER_DISTANCE_M,
  closerStart,
  combineCloser,
  needsCloserRetest,
  needsPinhole,
  triageDistance,
} from '../logic/triage';
import { acuityText, distanceRows } from './format';
import '../vision.css';

type Eye = 'right' | 'left';
const EYES: Eye[] = ['right', 'left'];

type Step =
  | { k: 'intro' }
  | { k: 'age' }
  | { k: 'calibrate' }
  | { k: 'distance' }
  | { k: 'howto' }
  | { k: 'cover'; eye: Eye; pinhole: boolean }
  | { k: 'test'; eye: Eye; pinhole: boolean; closer?: EyeAcuity }
  /** Failed the largest letter, which was smaller than 6/60: offer a re-test at 1 m. */
  | { k: 'closer'; eye: Eye; r: EyeAcuity }
  | { k: 'pinholeOffer'; eye: Eye }
  | { k: 'result' }
  | { k: 'stopped' };

type PerEye = Partial<Record<Eye, EyeAcuity>>;

/** Builds the TestResult for the referral card / register. */
export function buildDistanceResult(
  eyes: Record<Eye, EyeAcuity>,
  pinhole: PerEye,
  distanceM: number,
  cal: Calibration,
  age: number | undefined,
  /** Some eye was re-tested at 1 m because the screen could not draw a 6/60 letter at the full distance. */
  closer = false,
): TestResult {
  const calibrated = cal.method === 'card';
  const tri = triageDistance({ right: eyes.right, left: eyes.left, age, calibrated, pinhole });
  const metrics: TestResult['metrics'] = {
    r: encodeAcuity(eyes.right),
    l: encodeAcuity(eyes.left),
    d: r1(distanceM),
    cal: calibrated ? 1 : 0,
  };
  if (closer) metrics.m1 = 1;
  if (pinhole.right || pinhole.left) {
    metrics.ph = tri.advice.includes('advice.pinholeHelps') ? 1 : 0;
    if (pinhole.right) metrics.pr = encodeAcuity(pinhole.right);
    if (pinhole.left) metrics.pl = encodeAcuity(pinhole.left);
  }
  return {
    testId: 'vision',
    status: tri.status,
    completedAt: Date.now(),
    summary: tri.summary,
    summaryParams: { r: acuityText(eyes.right), l: acuityText(eyes.left) },
    metrics,
    advice: tri.advice,
  };
}

/** Tumbling-E testing works from about 3 years of age. */
const validAge = (n: number) => Number.isInteger(n) && n >= 3 && n <= 110;

/** Distance visual acuity with a helper: tumbling E at 2 or 3 m, right eye then left, optional pinhole. */
export function DistanceTest({ person, onComplete, onExit }: ModuleProps) {
  const t = useT('vision');
  const [step, setStep] = useState<Step>({ k: 'intro' });
  const [cal, setCal] = useState<Calibration | null>(getCalibration);
  const [distanceM, setDistanceM] = useState(2);
  const [eyes, setEyes] = useState<PerEye>({});
  const [pinhole, setPinhole] = useState<PerEye>({});
  const [closerUsed, setCloserUsed] = useState(false);
  // Children under 6 have a stricter pass line (6/9): ask instead of silently using the adult rule.
  const [age, setAge] = useState<number | undefined>(person.age);
  const [ageInput, setAgeInput] = useState('');
  const afterAge = (): Step => (cal ? { k: 'distance' } : { k: 'calibrate' });

  const eyeName = (e: Eye) => t(`eye.${e}`);
  const pxPerMm = (cal ?? ESTIMATE).pxPerMm;

  /** Next eye (after `after`) that should be offered the pinhole test, given final open-eye results. */
  const nextPinhole = useCallback(
    (res: PerEye, after?: Eye): Step => {
      const from = after ? EYES.indexOf(after) + 1 : 0;
      const eye = EYES.slice(from).find((e) => res[e] && needsPinhole(res[e]!));
      return eye ? { k: 'pinholeOffer', eye } : { k: 'result' };
    },
    [],
  );

  /** Store an open-eye result and move on (left eye, then pinhole offers, then the result). */
  const acceptEye = (eye: Eye, r: EyeAcuity) => {
    const res = { ...eyes, [eye]: r };
    setEyes(res);
    setStep(eye === 'right' ? { k: 'cover', eye: 'left', pinhole: false } : nextPinhole(res));
  };

  /** `atDistance` is set when `r` comes from the 1 m re-test of an eye that failed at the full distance. */
  const onEyeDone = (eye: Eye, isPinhole: boolean, r: EyeAcuity, atDistance?: EyeAcuity) => {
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
            <Button block onClick={() => setStep(age === undefined ? { k: 'age' } : afterAge())}>
              {t('common:start')}
            </Button>
          }
        >
          <Lead
            text={t('intro.lead')}
            speak={[t('intro.lead'), t('intro.helper'), t('intro.point'), t('intro.glasses')].join(' ')}
          />
          <Pointing />
          <Steps
            items={[
              { icon: '🧍', text: t('intro.helper') },
              { icon: '👉', text: t('intro.point') },
              { icon: '👓', text: t('intro.glasses') },
            ]}
          />
          {cal && (
            <Callout tone={isCard ? 'pass' : 'monitor'} icon={isCard ? '✓' : '!'}>
              <p>{t(isCard ? 'intro.calCard' : 'intro.calEstimate')}</p>
              <Button variant="secondary" size="md" onClick={() => setStep({ k: 'calibrate' })}>
                {t(isCard ? 'intro.measureAgain' : 'intro.measure')}
              </Button>
            </Callout>
          )}
        </Screen>
      );
    }

    case 'age': {
      const n = Number(ageInput);
      const ok = ageInput !== '' && validAge(n);
      return (
        <Screen
          title={t('age.title')}
          onBack={() => setStep({ k: 'intro' })}
          footer={
            <Button
              block
              disabled={!ok}
              onClick={() => {
                setAge(n);
                // kept on the person so later tests do not ask again
                updatePerson({ age: n });
                setStep(afterAge());
              }}
            >
              {t('common:next')}
            </Button>
          }
        >
          <Lead text={t('age.lead')} />
          <label className="vision-field">
            <span>{t('age.label')}</span>
            <input
              className="vision-input"
              type="number"
              inputMode="numeric"
              min={3}
              max={110}
              value={ageInput}
              onChange={(e) => setAgeInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
              aria-invalid={ageInput !== '' && !ok}
              autoFocus
            />
          </label>
          {ageInput !== '' && !ok && (
            <p className="vision-error" role="alert">
              {t('age.invalid')}
            </p>
          )}
        </Screen>
      );
    }

    case 'calibrate':
      return (
        <CalibrateScreen
          onDone={() => {
            setCal(getCalibration());
            setStep({ k: 'distance' });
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
          <Lead text={t('dist.lead')} speak={[t('dist.lead'), t(`dist.${distanceM}hint`), t('dist.tip')].join(' ')} />
          <DistancePicture metres={distanceM} />
          <div className="vision-options" role="radiogroup" aria-label={t('dist.title')}>
            {[2, 3].map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={distanceM === m}
                className={`vision-option ${distanceM === m ? 'vision-option--on' : ''}`}
                onClick={() => setDistanceM(m)}
              >
                <strong>{t(`dist.${m}`)}</strong>
                <span>{t(`dist.${m}hint`)}</span>
              </button>
            ))}
          </div>
          <Callout tone="monitor" icon="📏">
            {t('dist.tip')}
          </Callout>
          <p className="vision-muted">{t('dist.light')}</p>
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
            text={t('howto.person')}
            speak={[t('howto.person'), t('howto.helper'), t('howto.cantSee'), t('howto.noHelp')].join(' ')}
          />
          <Pointing />
          <Steps
            items={[
              { icon: '👉', text: t('howto.person') },
              { icon: '👆', text: t('howto.helper') },
              { icon: '?', text: t('howto.cantSee') },
              { icon: '🤐', text: t('howto.noHelp') },
            ]}
          />
        </Screen>
      );

    case 'cover': {
      const other: Eye = step.eye === 'right' ? 'left' : 'right';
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
          <Lead text={text} />
          {closerUsed && (
            <Callout tone="monitor" icon="📏">
              {t('closer.back', { m: distanceM })}
            </Callout>
          )}
          <CoverEye covered={other} />
          {step.pinhole && <Pinhole />}
          <p className="vision-muted">{t('cover.tip')}</p>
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
          <Lead text={t('closer.lead')} speak={[t('closer.lead'), t('closer.how')].join(' ')} />
          <DistancePicture metres={CLOSER_DISTANCE_M} />
          <p>{t('closer.how')}</p>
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
            text={t(`pin.lead.${step.eye}`)}
            speak={[t(`pin.lead.${step.eye}`), t('pin.step1'), t('pin.step2'), t('pin.step3')].join(' ')}
          />
          <Pinhole />
          <Steps
            items={[
              { icon: '📄', text: t('pin.step1') },
              { icon: '🖊️', text: t('pin.step2') },
              { icon: '👁️', text: t('pin.step3') },
            ]}
          />
        </Screen>
      );

    case 'stopped': {
      const result: TestResult = {
        testId: 'vision',
        status: 'inconclusive',
        completedAt: Date.now(),
        summary: 'result.inconclusive',
        metrics: { d: distanceM, cal: cal?.method === 'card' ? 1 : 0 },
        advice: ['advice.retry'],
      };
      return (
        <Screen
          title={t('stopped.title')}
          onBack={onExit}
          footer={
            <>
              <Button block onClick={restart}>
                {t('common:retry')}
              </Button>
              <Button block variant="secondary" onClick={() => onComplete({ ...result, completedAt: Date.now() })}>
                {t('stopped.save')}
              </Button>
            </>
          }
        >
          <Lead text={t('stopped.lead')} />
          <StatusBadge status="inconclusive" />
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

function DistanceResultScreen({ result, onDone, onRetry }: { result: TestResult; onDone: () => void; onRetry: () => void }) {
  const t = useT('vision');
  const summary = t(result.summary, result.summaryParams);
  const advice = (result.advice ?? []).map((a) => t(a));
  return (
    <Screen
      title={t('res.title')}
      footer={
        <>
          <Button block onClick={onDone}>
            {t('common:done')}
          </Button>
          <Button block variant="ghost" size="md" onClick={onRetry}>
            {t('common:retry')}
          </Button>
        </>
      }
    >
      <Card tone={result.status}>
        <div className="vision-result__head">
          <StatusBadge status={result.status} />
          <Say text={[summary, ...advice].join(' ')} />
        </div>
        <p className="vision-result__summary">{summary}</p>
      </Card>
      <DistanceScale result={result} />
      <ul className="vision-advice">
        {advice.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <p className="vision-muted">{t('common:disclaimer')}</p>
    </Screen>
  );
}

/** Scale + numbers for a finished distance result (also used as the module's ResultView). */
export function DistanceScale({ result }: { result: TestResult }) {
  const t = useT('vision');
  const rows = distanceRows(result.metrics, t);
  if (!rows) return null;
  return (
    <Card>
      <h2 className="vision-h2">{t('scale.title')}</h2>
      <AcuityScale kind="distance" rows={rows.rows} />
      <dl className="vision-facts">
        {rows.facts.map((f) => (
          <div key={f.k}>
            <dt>{f.k}</dt>
            <dd>
              <bdi>{f.v}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
