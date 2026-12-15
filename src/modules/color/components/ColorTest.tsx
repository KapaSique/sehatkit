import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { EyeOff, Glasses, Info, Lightbulb, MoonStar, Palette, Pointer, Ruler, SunMedium, type LucideIcon } from 'lucide-react';
import type { ModuleProps } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, ChoiceGrid, Progress, Screen } from '../../../ui';
import { NEED_ICON, STROKE, TIME_ICON } from '../../../ui/icons';
import { useStepFocus } from '../../../ui/useStepFocus';
import { AdviceList, Lead, Needs, Report, Speak, StepScreen } from '../../pulse/components/shared';
import { classifyColor, needsTritanTieBreak, type PlateAnswer } from '../logic/classify';
import { buildSequence, extraTritanPlate, type PlateItem } from '../logic/sequence';
import { ColorSummary } from './ColorResultView';
import { Plate } from './Plate';
import '../color.css';

type Phase = 'intro' | 'setup' | 'plates' | 'result';

/** A Lucide glyph at the app's stroke (decorative: the words next to it carry the meaning). */
const glyph = (Icon: LucideIcon, size = 24) => <Icon size={size} strokeWidth={STROKE} aria-hidden="true" />;

const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

/** A sample plate for the intro screen (fixed seed, demo kind: everyone can see the 5). */
const SAMPLE: PlateItem = { kind: 'demo', digit: 5, seed: 20261213, contrast: 0, level: 1, options: [] };

export function ColorTest({ onComplete, onExit }: ModuleProps) {
  const t = useT('color');
  const [phase, setPhase] = useState<Phase>('intro');
  const [seed, setSeed] = useState(newSeed);
  const [plates, setPlates] = useState<PlateItem[]>(() => buildSequence(seed));
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<PlateAnswer[]>([]);
  useStepFocus(phase);
  const lastAnswer = useRef(0);

  const outcome = useMemo(() => classifyColor(answers), [answers]);
  const plate = plates[idx];

  const restart = () => {
    const s = newSeed();
    setSeed(s);
    setPlates(buildSequence(s));
    setIdx(0);
    setAnswers([]);
    setPhase('setup');
  };

  const answer = useCallback(
    (value: string) => {
      const now = Date.now();
      // ignore an accidental double tap that would land on the next plate
      if (now - lastAnswer.current < 350) return;
      lastAnswer.current = now;
      const p = plates[idx];
      const next = [...answers, { kind: p.kind, level: p.level, correct: value === String(p.digit) }];
      setAnswers(next);
      if (p.kind === 'demo' && value !== String(p.digit)) {
        setPhase('result');
        return;
      }
      if (idx + 1 < plates.length) {
        setIdx(idx + 1);
      } else if (needsTritanTieBreak(next)) {
        setPlates([...plates, extraTritanPlate(seed, p.digit)]);
        setIdx(idx + 1);
      } else {
        setPhase('result');
      }
    },
    [answers, idx, plates, seed],
  );

  // Keyboard: digit keys answer directly, N / 0 = "I see no number".
  useEffect(() => {
    if (phase !== 'plates') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'n' || k === '0') answer('none');
      else if (/^[1-9]$/.test(k) && plate.options.includes(Number(k))) answer(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, plate, answer]);

  const finish = () =>
    onComplete({
      testId: 'color',
      status: outcome.status,
      completedAt: Date.now(),
      summary: outcome.summary,
      metrics: { e: outcome.rgErrors, t: outcome.tritanErrors, ty: outcome.type },
      advice: outcome.advice,
    });

  if (phase === 'intro') {
    return (
      <Screen
        title={t('title')}
        onBack={onExit}
        footer={
          <Button block onClick={() => setPhase('setup')}>
            {t('common:start')}
          </Button>
        }
      >
        <Lead icon={glyph(Palette)} title={t('intro.heading')} speak={`${t('intro.heading')}. ${t('intro.why')} ${t('intro.how')}`} />
        <HStack gap={4} vAlign="center" className="color-intro">
          <Plate spec={SAMPLE} label={t('intro.sampleAria')} className="color-plate--small" />
          <Text type="large" weight="medium" textWrap="pretty" className="color-intro__how">
            {t('intro.how')}
          </Text>
        </HStack>
        <Text color="secondary" textWrap="pretty" display="block">
          {t('intro.why')}
        </Text>
        <Needs
          items={[
            { icon: NEED_ICON.light, label: t('common:need.light') },
            { icon: TIME_ICON, label: t('common:minutes', { n: 2 }) },
          ]}
        />
        <Callout icon={glyph(Info, 20)}>{t('calibration')}</Callout>
      </Screen>
    );
  }

  if (phase === 'setup') {
    const steps = [
      { icon: SunMedium, text: t('setup.bright') },
      { icon: MoonStar, text: t('setup.night') },
      { icon: Lightbulb, text: t('setup.light') },
      { icon: Glasses, text: t('setup.glasses') },
      { icon: Ruler, text: t('setup.distance') },
      { icon: Pointer, text: t('setup.answer') },
    ];
    return (
      <StepScreen
        title={t('title')}
        heading={t('setup.heading')}
        steps={steps}
        doneLabel={t('setup.go')}
        onDone={() => setPhase('plates')}
        onExit={() => setPhase('intro')}
      />
    );
  }

  if (phase === 'plates') {
    return (
      <Screen title={t('title')} onBack={restart}>
        <VStack gap={2}>
          <HStack gap={3} hAlign="between" vAlign="center">
            <Text type="label" color="secondary" hasTabularNumbers className="color-count">
              {t('plate.count', { n: idx + 1, total: plates.length })}
            </Text>
            <Speak text={t('plate.ask')} />
          </HStack>
          <Progress value={idx} max={plates.length} label={t('plate.count', { n: idx + 1, total: plates.length })} />
        </VStack>
        <Plate key={`${plate.seed}-${idx}`} spec={plate} label={t('plate.aria', { n: idx + 1 })} />
        <p className="color-ask" aria-live="polite">
          {t('plate.ask')}
        </p>
        <ChoiceGrid
          columns={4}
          options={plate.options.map((d) => ({ value: String(d), label: d, ariaLabel: t('plate.digit', { d }) }))}
          onChoose={answer}
        />
        <Button variant="secondary" block icon={glyph(EyeOff, 22)} className="color-none" onClick={() => answer('none')}>
          {t('plate.none')}
        </Button>
      </Screen>
    );
  }

  const tritanShown = plates.slice(0, answers.length).filter((p) => p.kind === 'tritan').length;
  return (
    <Screen
      title={t('title')}
      footer={
        <>
          <Button block onClick={finish}>
            {t('common:done')}
          </Button>
          <Button block variant="ghost" onClick={restart}>
            {t('common:retry')}
          </Button>
        </>
      }
    >
      <Lead icon={glyph(Palette)} title={t('result.heading')} speak={t(outcome.summary)} />
      <Report status={outcome.status} summary={t(outcome.summary)}>
        {!outcome.demoFailed && (
          <ColorSummary e={outcome.rgErrors} tr={outcome.tritanErrors} trTotal={tritanShown} ty={outcome.type} />
        )}
      </Report>
      <AdviceList title={t('common:results.advice')} items={outcome.advice.map((k) => t(k))} />
    </Screen>
  );
}
