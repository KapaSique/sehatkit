import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ModuleProps } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, Card, ChoiceGrid, Progress, Screen, StatusBadge, Steps } from '../../../ui';
import { Lead, Speak } from '../../pulse/components/shared';
import { classifyColor, needsTritanTieBreak, type PlateAnswer } from '../logic/classify';
import { buildSequence, extraTritanPlate, type PlateItem } from '../logic/sequence';
import { ColorSummary } from './ColorResultView';
import { Plate } from './Plate';
import '../color.css';

type Phase = 'intro' | 'setup' | 'plates' | 'result';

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
        <Lead icon="🎨" title={t('intro.heading')} speak={`${t('intro.heading')}. ${t('intro.why')} ${t('intro.how')}`} />
        <div className="color-intro">
          <Plate spec={SAMPLE} label={t('intro.sampleAria')} className="color-plate--small" />
          <div>
            <p>{t('intro.why')}</p>
            <p>{t('intro.how')}</p>
          </div>
        </div>
        <Card>
          <p className="color-needs">
            <span aria-hidden="true">💡</span> {t('common:need.light')} · <span aria-hidden="true">⏱️</span>{' '}
            {t('common:minutes', { n: 2 })}
          </p>
        </Card>
        <Callout icon="ℹ️">{t('calibration')}</Callout>
      </Screen>
    );
  }

  if (phase === 'setup') {
    const steps = [
      { icon: '☀️', text: t('setup.bright') },
      { icon: '🌙', text: t('setup.night') },
      { icon: '💡', text: t('setup.light') },
      { icon: '👓', text: t('setup.glasses') },
      { icon: '📏', text: t('setup.distance') },
      { icon: '👆', text: t('setup.answer') },
    ];
    return (
      <Screen
        title={t('title')}
        onBack={() => setPhase('intro')}
        footer={
          <Button block onClick={() => setPhase('plates')}>
            {t('setup.go')}
          </Button>
        }
      >
        <Lead icon="📋" title={t('setup.heading')} speak={[t('setup.heading'), ...steps.map((s) => s.text)].join('. ')} />
        <Steps items={steps} />
      </Screen>
    );
  }

  if (phase === 'plates') {
    return (
      <Screen title={t('title')} onBack={restart}>
        <div className="color-platehead">
          <span className="color-platehead__count">{t('plate.count', { n: idx + 1, total: plates.length })}</span>
          <Speak text={t('plate.ask')} />
        </div>
        <Progress value={idx} max={plates.length} label={t('plate.count', { n: idx + 1, total: plates.length })} />
        <Plate key={`${plate.seed}-${idx}`} spec={plate} label={t('plate.aria', { n: idx + 1 })} />
        <p className="color-ask" aria-live="polite">
          {t('plate.ask')}
        </p>
        <ChoiceGrid
          columns={4}
          options={plate.options.map((d) => ({ value: String(d), label: d, ariaLabel: t('plate.digit', { d }) }))}
          onChoose={answer}
        />
        <Button variant="secondary" block icon="🚫" onClick={() => answer('none')}>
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
      <Lead icon="🎨" title={t('result.heading')} speak={t(outcome.summary)} />
      <Card tone={outcome.status}>
        <StatusBadge status={outcome.status} />
        <p className="color-summary">{t(outcome.summary)}</p>
      </Card>
      {!outcome.demoFailed && (
        <ColorSummary e={outcome.rgErrors} tr={outcome.tritanErrors} trTotal={tritanShown} ty={outcome.type} />
      )}
      <ul className="color-advice">
        {outcome.advice.map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ul>
    </Screen>
  );
}
