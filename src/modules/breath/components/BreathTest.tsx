import { useCallback, useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  Activity,
  AudioWaveform,
  Baby,
  BedSingle,
  Cake,
  Check,
  ChevronRight,
  ChevronsDownUp,
  Eye,
  EyeClosed,
  Frown,
  Hand,
  MilkOff,
  PersonStanding,
  Pointer,
  Shirt,
  Siren,
  Smartphone,
  Tally5,
  ThermometerSun,
  Timer,
  TriangleAlert,
  Wind,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { updatePerson } from '../../../core/store';
import type { ModuleProps } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, ChoiceGrid, Progress, Screen } from '../../../ui';
import { NEED_ICON, STROKE, TIME_ICON } from '../../../ui/icons';
import { useStepFocus } from '../../../ui/useStepFocus';
import { AdviceList, Figure, Lead, Needs, Report, Speak, StepScreen, Wave } from '../../pulse/components/shared';
import type { BreathEstimate } from '../logic/accel';
import { rateFromTaps, recountRate, tapsLookUneven } from '../logic/taps';
import { fastThreshold, needsRecount, triageBreath } from '../logic/triage';
import { motionSupported, requestMotionPermission } from '../logic/motion';
import { AutoCounter, type AutoFailure } from './AutoCounter';
import { ageLabel } from '../format';
import { BreathGauge } from './BreathResultView';
import { BabyIllustration } from './Illustration';
import { TapCounter } from './TapCounter';
import '../breath.css';

type Phase =
  | 'intro'
  | 'age'
  | 'danger'
  | 'alert'
  | 'method'
  | 'tapIntro'
  | 'tap'
  | 'tapDone'
  | 'autoIntro'
  | 'auto'
  | 'autoDone'
  | 'result';

/** IMCI general danger signs + chest indrawing + stridor in a calm child ("yes" = sign present). */
const SIGNS = [{ id: 'drink' }, { id: 'vomit' }, { id: 'fits' }, { id: 'sleepy' }, { id: 'indrawing' }, { id: 'stridor' }] as const;
type SignId = (typeof SIGNS)[number]['id'];

/** A line picture per danger sign (helps people who read slowly; the question text carries the meaning). */
const SIGN_ICON: Record<SignId, LucideIcon> = {
  drink: MilkOff,
  vomit: Frown,
  fits: Zap,
  sleepy: EyeClosed,
  indrawing: ChevronsDownUp,
  stridor: AudioWaveform,
};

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

/** The danger signs that were answered "yes", each with its picture. */
function SignList({ ids, t }: { ids: readonly SignId[]; t: T }) {
  return (
    <ul className="breath-signlist">
      {ids.map((id) => {
        const Icon = SIGN_ICON[id];
        return (
          <li key={id} className="breath-signlist__item">
            <Icon size={20} strokeWidth={STROKE} aria-hidden="true" />
            <Text textWrap="pretty">{t(`danger.${id}`)}</Text>
          </li>
        );
      })}
    </ul>
  );
}

/** One counting method: a large card-like button (icon tile, title, one line of help). */
function MethodCard({ icon, title, sub, onClick }: { icon: LucideIcon; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" className="breath-method" onClick={onClick}>
      <span className="pulse-tile" aria-hidden="true">
        {glyph(icon, 26)}
      </span>
      <span className="breath-method__text">
        <span className="breath-method__title">{title}</span>
        <span className="breath-method__sub">{sub}</span>
      </span>
      <ChevronRight className="sk-flip breath-method__chev" size={20} strokeWidth={STROKE} aria-hidden="true" />
    </button>
  );
}

export function BreathTest({ person, onComplete, onExit }: ModuleProps) {
  const t = useT('breath');
  const knownMonths = person.age !== undefined && person.age >= 1 ? Math.round(person.age * 12) : undefined;
  const [ageMonths, setAgeMonths] = useState<number | undefined>(knownMonths);
  const [ageStep, setAgeStep] = useState<'kind' | 'months' | 'years'>(person.age === 0 ? 'months' : 'kind');
  const [phase, setPhase] = useState<Phase>('intro');
  const [signIdx, setSignIdx] = useState(0);
  const [signs, setSigns] = useState<boolean[]>([]);
  const [counts, setCounts] = useState<number[]>([]);
  const [uneven, setUneven] = useState(false);
  const [auto, setAuto] = useState<BreathEstimate | null>(null);
  const [autoFail, setAutoFail] = useState<AutoFailure | null>(null);
  const [final, setFinal] = useState<{ rate: number; mode: 't' | 'a' } | null>(null);
  useStepFocus(`${phase}-${ageStep}-${signIdx}`);

  const dangerSign = signs.some(Boolean);
  const age = ageMonths ?? 0;
  const limit = fastThreshold(age);
  const tapRate = recountRate(counts);

  const onTapDone = useCallback((taps: number[]) => {
    setCounts((c) => [...c, rateFromTaps(taps)].slice(-2));
    setUneven(tapsLookUneven(taps));
    setPhase('tapDone');
  }, []);
  const onAutoDone = useCallback((e: BreathEstimate) => {
    setAuto(e);
    setAutoFail(null);
    setPhase('autoDone');
  }, []);
  const onAutoFail = useCallback((r: AutoFailure) => {
    setAuto(null);
    setAutoFail(r);
    setPhase('autoDone');
  }, []);

  const tri = useMemo(
    () => triageBreath({ rate: final?.rate ?? null, ageMonths: age, dangerSign }),
    [final, age, dangerSign],
  );

  const finish = () => {
    const metrics: Record<string, number | string> = { am: age, ds: dangerSign ? 1 : 0 };
    if (final) {
      metrics.br = final.rate;
      metrics.mode = final.mode;
    }
    onComplete({
      testId: 'breath',
      status: tri.status,
      completedAt: Date.now(),
      summary: tri.summary,
      summaryParams: final ? { rate: final.rate, limit: tri.threshold } : { limit: tri.threshold },
      metrics,
      advice: tri.advice,
    });
  };

  const answerSign = (yes: boolean) => {
    const next = [...signs.slice(0, signIdx), yes];
    setSigns(next);
    if (signIdx + 1 < SIGNS.length) setSignIdx(signIdx + 1);
    else setPhase(next.some(Boolean) ? 'alert' : 'method');
  };

  const startAuto = async () => {
    // must run inside the click handler for the iOS permission prompt
    const ok = await requestMotionPermission();
    if (!ok) {
      onAutoFail('denied');
      return;
    }
    setPhase('auto');
  };

  // ---------- screens ----------
  const foundSigns = SIGNS.filter((_, i) => signs[i]).map((s) => s.id);

  if (phase === 'intro') {
    return (
      <Screen
        title={t('title')}
        onBack={onExit}
        footer={
          <Button block onClick={() => setPhase(ageMonths === undefined ? 'age' : 'danger')}>
            {t('common:start')}
          </Button>
        }
      >
        <Lead icon={glyph(Wind)} title={t('intro.heading')} speak={`${t('intro.heading')}. ${t('intro.why')} ${t('intro.how')}`} />
        <div className="pulse-panel">
          <BabyIllustration label={t('illu.tap')} />
        </div>
        <Text type="large" weight="medium" textWrap="pretty" display="block">
          {t('intro.how')}
        </Text>
        <Text color="secondary" textWrap="pretty" display="block">
          {t('intro.why')}
        </Text>
        <Needs
          items={[
            { icon: NEED_ICON.helper, label: t('common:need.helper') },
            { icon: TIME_ICON, label: t('common:minutes', { n: 3 }) },
          ]}
        />
      </Screen>
    );
  }

  if (phase === 'age') {
    const pick = (months: number) => {
      setAgeMonths(months);
      // kept on the person so later tests (heart rate…) reuse it; "13+" is not an exact age, so it is not stored
      if (months < 156) updatePerson({ age: Math.round((months / 12) * 1000) / 1000 });
      setPhase('danger');
    };
    const q = ageStep === 'kind' ? t('age.heading') : ageStep === 'months' ? t('age.months') : t('age.years');
    return (
      <Screen
        title={t('title')}
        onBack={() => (ageStep === 'kind' || person.age === 0 ? setPhase('intro') : setAgeStep('kind'))}
      >
        <Lead icon={glyph(Cake)} title={q} speak={q} />
        {ageStep === 'kind' && (
          <ChoiceGrid
            columns={1}
            options={[
              {
                value: 'baby',
                label: (
                  <span className="breath-kind">
                    {glyph(Baby, 28)}
                    {t('age.baby')}
                  </span>
                ),
              },
              {
                value: 'child',
                label: (
                  <span className="breath-kind">
                    {glyph(PersonStanding, 28)}
                    {t('age.child')}
                  </span>
                ),
              },
            ]}
            onChoose={(v) => setAgeStep(v === 'baby' ? 'months' : 'years')}
          />
        )}
        {ageStep === 'months' && (
          <ChoiceGrid
            columns={4}
            options={Array.from({ length: 12 }, (_, m) => ({
              value: String(m),
              label: m === 0 ? '<1' : m,
              ariaLabel: m === 0 ? t('age.m0') : t('age.mAria', { n: m }),
            }))}
            onChoose={(v) => pick(Number(v))}
          />
        )}
        {ageStep === 'years' && (
          <ChoiceGrid
            columns={4}
            options={Array.from({ length: 13 }, (_, i) => ({
              value: String(i + 1),
              label: i + 1 === 13 ? '13+' : i + 1,
              ariaLabel: i + 1 === 13 ? t('age.adult') : t('age.yAria', { n: i + 1 }),
            }))}
            onChoose={(v) => pick(Number(v) * 12)}
          />
        )}
        {ageStep !== 'kind' && (
          <Text color="secondary" textWrap="pretty" display="block">
            {ageStep === 'months' ? t('age.monthsHint') : t('age.yearsHint')}
          </Text>
        )}
      </Screen>
    );
  }

  if (phase === 'danger') {
    const s = SIGNS[signIdx];
    const q = t(`danger.${s.id}`);
    const Icon = SIGN_ICON[s.id];
    const count = t('danger.count', { n: signIdx + 1, total: SIGNS.length });
    return (
      <Screen
        title={t('danger.heading')}
        onBack={() => (signIdx > 0 ? setSignIdx(signIdx - 1) : setPhase(knownMonths === undefined ? 'age' : 'intro'))}
      >
        <Progress value={signIdx} max={SIGNS.length} label={count} />
        <Card padding={5} {...({ className: 'breath-q' } as object)}>
          <VStack gap={4}>
            <HStack gap={3} hAlign="between" vAlign="start">
              <span className="pulse-glyph" aria-hidden="true">
                <Icon size={40} strokeWidth={STROKE} />
              </span>
              <Speak text={q} />
            </HStack>
            <VStack gap={2}>
              <Text type="label" color="secondary" hasTabularNumbers className="pulse-kicker">
                {count}
              </Text>
              <Heading level={2} textWrap="balance" className="pulse-lead__title">
                {q}
              </Heading>
            </VStack>
            {s.id === 'indrawing' && (
              <Text color="secondary" textWrap="pretty" display="block">
                {t('danger.indrawingHint')}
              </Text>
            )}
          </VStack>
        </Card>
        <ChoiceGrid columns={2} options={yesNo(t)} onChoose={(v) => answerSign(v === 'yes')} />
      </Screen>
    );
  }

  if (phase === 'alert') {
    return (
      <Screen
        title={t('alert.heading')}
        onBack={() => setPhase('danger')}
        footer={
          <>
            <Button variant="danger" block onClick={() => setPhase('result')}>
              {t('alert.finish')}
            </Button>
            <Button variant="secondary" block onClick={() => setPhase('method')}>
              {t('alert.count')}
            </Button>
          </>
        }
      >
        <Lead tone="urgent" icon={glyph(Siren)} title={t('alert.text')} speak={`${t('alert.heading')} ${t('alert.text')}`} />
        <Callout tone="urgent" icon={glyph(TriangleAlert, 20)}>
          <Text weight="semibold">{t('alert.signs')}</Text>
          <SignList ids={foundSigns} t={t} />
        </Callout>
        <HStack gap={3} vAlign="start" className="breath-note">
          {glyph(ThermometerSun, 22)}
          <Text textWrap="pretty">{t('advice.keepWarm')}</Text>
        </HStack>
      </Screen>
    );
  }

  if (phase === 'method') {
    const canAuto = motionSupported();
    return (
      <Screen title={t('title')} onBack={() => setPhase(dangerSign ? 'alert' : 'danger')}>
        <Lead icon={glyph(Tally5)} title={t('method.heading')} speak={`${t('method.heading')} ${t('method.tap')}. ${t('method.tapSub')}`} />
        <VStack gap={3}>
          <MethodCard icon={Pointer} title={t('method.tap')} sub={t('method.tapSub')} onClick={() => setPhase('tapIntro')} />
          {canAuto && <MethodCard icon={Smartphone} title={t('method.auto')} sub={t('method.autoSub')} onClick={() => setPhase('autoIntro')} />}
        </VStack>
      </Screen>
    );
  }

  if (phase === 'tapIntro') {
    const steps = [
      { icon: BedSingle, text: t('tap.calm') },
      { icon: Shirt, text: t('tap.clothes') },
      { icon: Eye, text: t('tap.watch') },
      { icon: Pointer, text: t('tap.tap') },
    ];
    return (
      <StepScreen
        key="tap"
        title={t('title')}
        heading={t('tap.heading')}
        steps={steps}
        illustration={<BabyIllustration label={t('illu.tap')} />}
        doneLabel={t('tap.go')}
        onDone={() => setPhase('tap')}
        onExit={() => setPhase('method')}
      />
    );
  }

  if (phase === 'tap') {
    return (
      <Screen title={t('tap.heading')} onBack={() => setPhase('tapIntro')}>
        <TapCounter onDone={onTapDone} />
      </Screen>
    );
  }

  if (phase === 'tapDone') {
    const rate = tapRate ?? 0;
    const close = counts.length === 1 && (needsRecount(rate, age) || uneven);
    const useIt = () => {
      setFinal({ rate, mode: 't' });
      setPhase('result');
    };
    const again = () => setPhase('tap');
    const msg = counts.length >= 2 ? t('done.both', { a: counts[0], b: counts[1], rate }) : t('done.rate', { rate });
    return (
      <Screen
        title={t('done.heading')}
        footer={
          close ? (
            <>
              <Button block onClick={again}>
                {t('done.again')}
              </Button>
              <Button block variant="secondary" onClick={useIt}>
                {t('done.use')}
              </Button>
            </>
          ) : (
            <>
              <Button block onClick={useIt}>
                {t('done.see')}
              </Button>
              <Button block variant="ghost" onClick={again}>
                {t('done.again')}
              </Button>
            </>
          )
        }
      >
        <Lead icon={glyph(Timer)} title={msg} speak={`${t('done.heading')}. ${msg}${close ? ` ${t('done.close', { limit })}` : ''}`} />
        <Card padding={5}>
          <Figure value={rate} unit={t('gauge.perMin')} />
        </Card>
        {counts.length === 1 && needsRecount(rate, age) && (
          <Callout tone="monitor" icon={glyph(TriangleAlert, 20)}>
            {t('done.close', { limit })}
          </Callout>
        )}
        {counts.length === 1 && uneven && (
          <Callout tone="monitor" icon={glyph(Activity, 20)}>
            {t('done.uneven')}
          </Callout>
        )}
      </Screen>
    );
  }

  if (phase === 'autoIntro') {
    const steps = [
      { icon: BedSingle, text: t('auto.lie') },
      { icon: Smartphone, text: t('auto.place') },
      { icon: Hand, text: t('auto.hands') },
      { icon: Pointer, text: t('auto.note') },
    ];
    return (
      <StepScreen
        key="auto"
        title={t('title')}
        heading={t('auto.heading')}
        steps={steps}
        illustration={<BabyIllustration phone label={t('illu.auto')} />}
        doneLabel={t('auto.go')}
        onDone={() => void startAuto()}
        onExit={() => setPhase('method')}
      />
    );
  }

  if (phase === 'auto') {
    return (
      <Screen title={t('auto.heading')}>
        <AutoCounter onDone={onAutoDone} onFail={onAutoFail} onCancel={() => setPhase('autoIntro')} />
      </Screen>
    );
  }

  if (phase === 'autoDone') {
    const good = auto?.quality === 'good' && auto.rate != null;
    const msg = good
      ? t('auto.good', { rate: auto.rate! })
      : t(`auto.${autoFail ?? auto?.quality ?? 'unclear'}`);
    return (
      <Screen
        title={t('auto.heading')}
        footer={
          good ? (
            <>
              <Button
                block
                onClick={() => {
                  setFinal({ rate: auto.rate!, mode: 'a' });
                  setPhase('result');
                }}
              >
                {t('done.use')}
              </Button>
              <Button block variant="secondary" onClick={() => setPhase('tapIntro')}>
                {t('auto.check')}
              </Button>
            </>
          ) : (
            <>
              <Button block onClick={() => setPhase('tapIntro')}>
                {t('auto.tapInstead')}
              </Button>
              {autoFail !== 'nosensor' && (
                <Button block variant="ghost" onClick={() => setPhase('autoIntro')}>
                  {t('auto.retry')}
                </Button>
              )}
            </>
          )
        }
      >
        <Lead icon={glyph(good ? Activity : TriangleAlert)} title={msg} speak={msg} />
        {(good || (auto && auto.waveform.length > 0)) && (
          <Card padding={5}>
            <VStack gap={4}>
              {good && <Figure value={auto.rate} unit={t('gauge.perMin')} />}
              {auto && auto.waveform.length > 0 && <WaveSnippet values={auto.waveform} label={t('auto.wave')} />}
            </VStack>
          </Card>
        )}
      </Screen>
    );
  }

  // result
  const params = { rate: final?.rate ?? 0, limit: tri.threshold };
  const summary = t(tri.summary, params);
  return (
    <Screen
      title={t('title')}
      footer={
        <Button block onClick={finish}>
          {t('common:done')}
        </Button>
      }
    >
      <Lead icon={glyph(Wind)} title={t('result.heading')} speak={`${summary} ${tri.advice.map((k) => t(k)).join(' ')}`} />
      <Report
        status={tri.status}
        figure={final ? <Figure value={final.rate} unit={t('gauge.perMin')} /> : undefined}
        summary={summary}
        source={[t('rv.age', { age: ageLabel(t, age) }), final ? t(`rv.mode.${final.mode}`) : ''].filter(Boolean).join(' · ')}
      >
        {final && <BreathGauge rate={final.rate} ageMonths={age} />}
      </Report>
      {dangerSign && (
        <Callout tone="urgent" icon={glyph(TriangleAlert, 20)}>
          <Text weight="semibold">{t('result.signs')}</Text>
          <SignList ids={foundSigns} t={t} />
        </Callout>
      )}
      <AdviceList title={t('common:results.advice')} items={tri.advice.map((k) => t(k))} />
    </Screen>
  );
}

/** Static view of the recorded breathing wave (last 20 s). */
function WaveSnippet({ values, label }: { values: Float64Array; label: string }) {
  const tail = useMemo(() => values.slice(Math.max(0, values.length - 20 * 20)), [values]);
  return <Wave data={tail} height={90} label={label} />;
}
