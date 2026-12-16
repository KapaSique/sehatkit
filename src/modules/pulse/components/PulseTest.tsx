import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  Activity,
  Armchair,
  Baby,
  Cake,
  CameraOff,
  Check,
  Feather,
  Fingerprint,
  Frown,
  HeartCrack,
  HeartPulse,
  Hourglass,
  ShieldCheck,
  Stethoscope,
  ThermometerSun,
  Timer,
  UserRound,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { updatePerson } from '../../../core/store';
import type { ModuleProps } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, ChoiceGrid, Screen } from '../../../ui';
import { NEED_ICON, STROKE, TIME_ICON } from '../../../ui/icons';
import { wholeNumber } from '../../../ui/text';
import { useStepFocus } from '../../../ui/useStepFocus';
import { PPG_FS, analysePpg } from '../logic/ppg';
import { triagePulse } from '../logic/triage';
import { FingerIllustration } from './FingerIllustration';
import { PulseGauge } from './PulseResultView';
import { describeEstimate, describeProbe } from '../logic/probe';
import type { CamError } from './camera';
import { PulseMeasure, type Recording } from './PulseMeasure';
import { buzz, debugPulse, useWakeLock } from './device';
import { AdviceList, DebugLine, Figure, Lead, Needs, Report, Ring, StepScreen, Wave } from './shared';
import '../pulse.css';

type Phase = 'intro' | 'age' | 'rest' | 'resting' | 'howto' | 'measure' | 'camFail' | 'symptoms' | 'result';

type T = (k: string, p?: Record<string, string | number>) => string;

/** A Lucide glyph at the app's stroke (decorative: the words next to it carry the meaning). */
const glyph = (Icon: LucideIcon, size = 24) => <Icon size={size} strokeWidth={STROKE} aria-hidden="true" />;

/** Yes / No answer labels: glyph + word. */
const yesNo = (t: T) => [
  {
    value: 'yes',
    label: (
      <span className="pulse-yn">
        <Check size={26} strokeWidth={2.25} aria-hidden="true" />
        {t('common:yes')}
      </span>
    ),
  },
  {
    value: 'no',
    label: (
      <span className="pulse-yn">
        <X size={26} strokeWidth={2.25} aria-hidden="true" />
        {t('common:no')}
      </span>
    ),
  },
];

/** Warning symptoms asked after the measurement, each with a line picture. */
const SYMPTOMS: { key: string; icon: LucideIcon }[] = [
  { key: 'sym.chest', icon: HeartCrack },
  { key: 'sym.faint', icon: Frown },
  { key: 'sym.breath', icon: Wind },
];

/** AHA/ESC: resting heart rate is measured after about 5 minutes of quiet sitting. */
const REST_S = 5 * 60;
/** Minimum recording to analyse (the analysis itself needs ≥ 6 s after resampling). */
const MIN_SAMPLES = 6 * PPG_FS;

export function PulseTest({ person, onComplete, onExit }: ModuleProps) {
  const t = useT('pulse');
  const [phase, setPhase] = useState<Phase>('intro');
  // Normal ranges are age-specific (an infant's normal is an adult's "fast"): never guess — ask when unknown.
  const [age, setAge] = useState<number | undefined>(person.age);
  const [resting, setResting] = useState(true);
  const [symptoms, setSymptoms] = useState(false);
  const [rec, setRec] = useState<Recording | null>(null);
  const [camError, setCamError] = useState<CamError>('other');
  useStepFocus(phase);

  const est = useMemo(
    () => (rec && rec.samples.length >= MIN_SAMPLES ? analysePpg(rec.samples, { fingerLossEvents: rec.losses }) : null),
    [rec],
  );
  const tri = useMemo(
    () =>
      triagePulse({
        bpm: est?.bpm ?? null,
        quality: est?.quality ?? 0,
        irregular: est?.irregular ?? false,
        resting,
        symptoms,
        ageYears: age,
      }),
    [est, resting, symptoms, age],
  );
  const bpm = est?.bpm != null && tri.status !== 'inconclusive' ? Math.round(est.bpm) : null;
  const quality = Math.round(est?.quality ?? 0);
  const { range } = tri;
  const params = { bpm: bpm ?? 0, lo: range.passLo, hi: range.passHi, mlo: range.monLo, mhi: range.monHi };

  const finish = () => {
    const metrics: Record<string, number | string> = {
      q: quality,
      irr: est?.irregular ? 1 : 0,
      rest: resting ? 1 : 0,
    };
    if (bpm != null) metrics.bpm = bpm;
    onComplete({
      testId: 'pulse',
      status: tri.status,
      completedAt: Date.now(),
      summary: tri.summary,
      summaryParams: params,
      metrics,
      advice: tri.advice,
    });
  };

  // ---------- screens ----------
  if (phase === 'intro') {
    return (
      <Screen
        title={t('title')}
        onBack={onExit}
        footer={
          <Button block onClick={() => setPhase(age === undefined ? 'age' : 'rest')}>
            {t('common:start')}
          </Button>
        }
      >
        <Lead icon={glyph(HeartPulse)} title={t('intro.heading')} speak={`${t('intro.heading')}. ${t('intro.why')} ${t('intro.how')}`} />
        <div className="pulse-panel pulse-panel--bleed">
          <FingerIllustration label={t('howto.aria')} />
        </div>
        <Text type="large" weight="medium" textWrap="pretty" display="block">
          {t('intro.how')}
        </Text>
        <Text color="secondary" textWrap="pretty" display="block">
          {t('intro.why')}
        </Text>
        <Needs
          items={[
            { icon: NEED_ICON.camera, label: t('common:need.camera') },
            { icon: NEED_ICON.light, label: t('common:need.light') },
            { icon: TIME_ICON, label: t('common:minutes', { n: 1 }) },
          ]}
        />
        <Text type="supporting" color="secondary" textWrap="pretty" display="block">
          {t('intro.note')}
        </Text>
      </Screen>
    );
  }

  if (phase === 'age') {
    return (
      <AgeStep
        onBack={() => setPhase('intro')}
        onAge={(years) => {
          setAge(years);
          // keep it on the person so later tests (vision, breathing…) do not ask again
          updatePerson({ age: years });
          setPhase('rest');
        }}
      />
    );
  }

  if (phase === 'rest') {
    return (
      <Screen title={t('title')} onBack={() => setPhase('intro')}>
        <Lead icon={glyph(Armchair)} title={t('rest.heading')} speak={`${t('rest.heading')} ${t('rest.why')}`} />
        <Text color="secondary" textWrap="pretty" display="block">
          {t('rest.why')}
        </Text>
        <ChoiceGrid
          columns={2}
          options={yesNo(t)}
          onChoose={(v) => {
            if (v === 'yes') {
              setResting(true);
              setPhase('howto');
            } else setPhase('resting');
          }}
        />
      </Screen>
    );
  }

  if (phase === 'resting') {
    return (
      <Screen
        title={t('rest.timerHeading')}
        onBack={() => setPhase('rest')}
        footer={
          <Button
            block
            variant="secondary"
            onClick={() => {
              setResting(false);
              setPhase('howto');
            }}
          >
            {t('rest.skip')}
          </Button>
        }
      >
        <RestTimer
          onDone={() => {
            setResting(true);
            setPhase('howto');
          }}
        />
      </Screen>
    );
  }

  if (phase === 'howto') {
    const steps = [
      { icon: Armchair, text: t('howto.sit') },
      { icon: Fingerprint, text: t('howto.cover') },
      { icon: Feather, text: t('howto.gentle') },
      { icon: Timer, text: t('howto.still') },
      { icon: ThermometerSun, text: t('howto.warm') },
    ];
    return (
      <StepScreen
        title={t('title')}
        heading={t('howto.heading')}
        steps={steps}
        illustration={<FingerIllustration label={t('howto.aria')} />}
        note={
          <HStack gap={2} vAlign="start" className="pulse-note">
            {glyph(ShieldCheck, 18)}
            <Text type="supporting" color="secondary" textWrap="pretty">
              {t('howto.privacy')}
            </Text>
          </HStack>
        }
        doneLabel={t('howto.go')}
        onDone={() => setPhase('measure')}
        onExit={() => setPhase('rest')}
      />
    );
  }

  if (phase === 'measure') {
    return (
      <Screen title={t('measure.heading')}>
        <PulseMeasure
          onDone={(r) => {
            setRec(r);
            setPhase('symptoms');
          }}
          onFail={(e) => {
            setCamError(e);
            setPhase('camFail');
          }}
          onCancel={() => setPhase('howto')}
          onGiveUp={(r) => {
            setRec(r);
            setPhase('symptoms');
          }}
        />
      </Screen>
    );
  }

  if (phase === 'camFail') {
    const msg = t(`cam.${camError}`);
    return (
      <Screen
        title={t('cam.heading')}
        onBack={() => setPhase('howto')}
        footer={
          <>
            {camError !== 'none' && (
              <Button block onClick={() => setPhase('measure')}>
                {t('common:retry')}
              </Button>
            )}
            <Button block variant="secondary" onClick={onExit}>
              {t('common:skip')}
            </Button>
          </>
        }
      >
        <Lead icon={glyph(CameraOff)} title={msg} speak={`${t('cam.heading')}. ${msg}`} />
      </Screen>
    );
  }

  if (phase === 'symptoms') {
    return (
      <Screen title={t('sym.heading')}>
        <Lead icon={glyph(Stethoscope)} title={t('sym.q')} speak={t('sym.q')} />
        <ul className="pulse-symlist">
          {SYMPTOMS.map(({ key, icon }) => (
            <li key={key} className="pulse-symlist__item">
              <span className="pulse-tile" aria-hidden="true">
                {glyph(icon, 22)}
              </span>
              <Text type="large" weight="medium" textWrap="pretty">
                {t(key)}
              </Text>
            </li>
          ))}
        </ul>
        <ChoiceGrid
          columns={2}
          options={yesNo(t)}
          onChoose={(v) => {
            setSymptoms(v === 'yes');
            setPhase('result');
          }}
        />
      </Screen>
    );
  }

  // result
  const summary = t(tri.summary, params);
  const again = () => {
    setRec(null);
    setPhase('howto');
  };
  return (
    <Screen
      title={t('title')}
      footer={
        <>
          <Button block onClick={finish}>
            {t('common:done')}
          </Button>
          <Button block variant="ghost" onClick={again}>
            {t('result.again')}
          </Button>
        </>
      }
    >
      <Lead icon={glyph(HeartPulse)} title={t('result.heading')} speak={`${summary} ${tri.advice.map((k) => t(k)).join(' ')}`} />
      <Report
        status={tri.status}
        figure={bpm != null ? <Figure value={bpm} unit={t('gauge.perMin')} /> : undefined}
        summary={summary}
        source={`${t('rv.quality', { q: quality })} · ${t(resting ? 'rv.rest' : 'rv.notRest')}`}
      >
        {bpm != null && <PulseGauge bpm={bpm} lo={range.passLo} hi={range.passHi} mlo={range.monLo} mhi={range.monHi} />}
      </Report>
      {est?.irregular && (
        <Callout tone="refer" icon={glyph(Activity, 20)}>
          {t('result.irrNote')}
        </Callout>
      )}
      {est && est.peaks.length > 2 && tri.status !== 'inconclusive' && (
        <Card padding={4}>
          <VStack gap={3}>
            <Text type="label">{t('result.beats')}</Text>
            <BeatStrip wave={est.waveform} peaks={est.peaks} label={t('result.beats')} />
          </VStack>
        </Card>
      )}
      <AdviceList title={t('common:results.advice')} items={tri.advice.map((k) => t(k))} />
      <Text type="supporting" color="secondary" textWrap="pretty" display="block">
        {t('result.limits')}
      </Text>
      {rec && debugPulse() && (
        <DebugLine text={`${describeProbe(rec.probe)}${est ? ` · ${describeEstimate(est, rec.losses)}` : ''}`} />
      )}
    </Screen>
  );
}

const validYears = (n: number) => Number.isInteger(n) && n >= 1 && n <= 120;

/** Age question (same pattern as the breathing check): baby → months, everyone else → years. */
function AgeStep({ onAge, onBack }: { onAge: (years: number) => void; onBack: () => void }) {
  const t = useT('pulse');
  const [kind, setKind] = useState<'kind' | 'months' | 'years'>('kind');
  const [input, setInput] = useState('');
  useStepFocus(kind);
  const n = Number(input);
  const ok = input !== '' && validYears(n);
  const q = kind === 'kind' ? t('age.heading') : kind === 'months' ? t('age.months') : t('age.years');
  return (
    <Screen
      title={t('title')}
      onBack={() => (kind === 'kind' ? onBack() : setKind('kind'))}
      footer={
        kind === 'years' ? (
          <Button block disabled={!ok} onClick={() => onAge(n)}>
            {t('common:next')}
          </Button>
        ) : undefined
      }
    >
      <Lead icon={glyph(Cake)} title={q} speak={kind === 'kind' ? `${q} ${t('age.why')}` : q} />
      {kind === 'kind' && (
        <>
          <Text color="secondary" textWrap="pretty" display="block">
            {t('age.why')}
          </Text>
          <ChoiceGrid
            columns={1}
            options={[
              {
                value: 'baby',
                label: (
                  <span className="pulse-kind">
                    {glyph(Baby, 28)}
                    {t('age.baby')}
                  </span>
                ),
              },
              {
                value: 'older',
                label: (
                  <span className="pulse-kind">
                    {glyph(UserRound, 28)}
                    {t('age.older')}
                  </span>
                ),
              },
            ]}
            onChoose={(v) => setKind(v === 'baby' ? 'months' : 'years')}
          />
        </>
      )}
      {kind === 'months' && (
        <ChoiceGrid
          columns={4}
          options={Array.from({ length: 12 }, (_, m) => ({
            value: String(m),
            label: m === 0 ? '<1' : m,
            ariaLabel: m === 0 ? t('age.m0') : t('age.mAria', { n: m }),
          }))}
          // fractional years, same convention as the profile screen
          onChoose={(v) => onAge(Math.round((Number(v) / 12) * 1000) / 1000)}
        />
      )}
      {kind === 'years' && (
        <>
          <label className="pulse-field">
            <Text type="label">{t('age.label')}</Text>
            <input
              className="pulse-input"
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              value={input}
              onChange={(e) => setInput(wholeNumber(e.target.value))}
              aria-invalid={input !== '' && !ok}
              autoFocus
            />
          </label>
          {input !== '' && !ok && (
            <p className="pulse-error" role="alert">
              {t('age.invalid')}
            </p>
          )}
        </>
      )}
    </Screen>
  );
}

/** Five-minute rest countdown before measuring. */
function RestTimer({ onDone }: { onDone: () => void }) {
  const t = useT('pulse');
  const [left, setLeft] = useState(REST_S);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useWakeLock(true);
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => {
      const l = Math.max(0, REST_S - Math.floor((Date.now() - start) / 1000));
      setLeft(l);
      if (l === 0) {
        window.clearInterval(id);
        buzz([200, 100, 200]);
        done.current();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <>
      <Lead icon={glyph(Hourglass)} title={t('rest.timer')} speak={t('rest.timer')} />
      <Ring value={(REST_S - left) / REST_S} size={220}>
        <p className="pulse-rest__time" role="timer" aria-label={t('rest.left', { time })}>
          {time}
        </p>
      </Ring>
      <Text color="secondary" justify="center" textWrap="pretty" display="block">
        {t('rest.why')}
      </Text>
    </>
  );
}

/** Last ~10 s of the recorded pulse wave with the detected beats marked. */
function BeatStrip({ wave, peaks, label }: { wave: Float64Array; peaks: number[]; label: string }) {
  const { values, markers } = useMemo(() => {
    const from = Math.max(0, wave.length - 10 * PPG_FS);
    return { values: wave.slice(from), markers: peaks.filter((p) => p >= from).map((p) => p - from) };
  }, [wave, peaks]);
  return <Wave data={values} markers={markers} height={96} label={label} />;
}
