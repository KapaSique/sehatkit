import { useCallback, useMemo, useState } from 'react';
import { updatePerson } from '../../../core/store';
import type { ModuleProps } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, Card, ChoiceGrid, Progress, Screen, StatusBadge, Steps } from '../../../ui';
import { Lead, Wave } from '../../pulse/components/shared';
import type { BreathEstimate } from '../logic/accel';
import { rateFromTaps, recountRate, tapsLookUneven } from '../logic/taps';
import { fastThreshold, needsRecount, triageBreath } from '../logic/triage';
import { AutoCounter, motionSupported, requestMotionPermission, type AutoFailure } from './AutoCounter';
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
const SIGNS = [
  { id: 'drink', icon: '🍼' },
  { id: 'vomit', icon: '🤮' },
  { id: 'fits', icon: '⚡' },
  { id: 'sleepy', icon: '😴' },
  { id: 'indrawing', icon: '🫁' },
  { id: 'stridor', icon: '🔊' },
] as const;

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
        <Lead icon="🫁" title={t('intro.heading')} speak={`${t('intro.heading')}. ${t('intro.why')} ${t('intro.how')}`} />
        <BabyIllustration label={t('illu.tap')} />
        <p>{t('intro.why')}</p>
        <p>{t('intro.how')}</p>
        <Card>
          <p className="breath-needs">
            <span aria-hidden="true">🧑‍🤝‍🧑</span> {t('common:need.helper')} · <span aria-hidden="true">⏱️</span>{' '}
            {t('common:minutes', { n: 3 })}
          </p>
        </Card>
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
        <Lead icon="🎂" title={q} speak={q} />
        {ageStep === 'kind' && (
          <ChoiceGrid
            columns={1}
            options={[
              { value: 'baby', label: `👶 ${t('age.baby')}` },
              { value: 'child', label: `🧒 ${t('age.child')}` },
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
        {ageStep !== 'kind' && <p className="breath-hint">{ageStep === 'months' ? t('age.monthsHint') : t('age.yearsHint')}</p>}
      </Screen>
    );
  }

  if (phase === 'danger') {
    const s = SIGNS[signIdx];
    const q = t(`danger.${s.id}`);
    return (
      <Screen
        title={t('danger.heading')}
        onBack={() => (signIdx > 0 ? setSignIdx(signIdx - 1) : setPhase(knownMonths === undefined ? 'age' : 'intro'))}
      >
        <Progress value={signIdx} max={SIGNS.length} label={t('danger.count', { n: signIdx + 1, total: SIGNS.length })} />
        <p className="breath-hint">{t('danger.count', { n: signIdx + 1, total: SIGNS.length })}</p>
        <div className="breath-sign" aria-hidden="true">
          {s.icon}
        </div>
        <Lead title={q} speak={q} />
        {s.id === 'indrawing' && <p className="breath-hint">{t('danger.indrawingHint')}</p>}
        <ChoiceGrid
          columns={2}
          options={[
            { value: 'yes', label: `✓ ${t('common:yes')}` },
            { value: 'no', label: `✕ ${t('common:no')}` },
          ]}
          onChoose={(v) => answerSign(v === 'yes')}
        />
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
        <Lead icon="🚨" title={t('alert.text')} speak={`${t('alert.heading')} ${t('alert.text')}`} />
        <Callout tone="urgent" icon="‼">
          <strong>{t('alert.signs')}</strong>
          <ul className="breath-signlist">
            {SIGNS.filter((_, i) => signs[i]).map((s) => (
              <li key={s.id}>
                <span aria-hidden="true">{s.icon}</span> {t(`danger.${s.id}`)}
              </li>
            ))}
          </ul>
        </Callout>
        <p>{t('advice.keepWarm')}</p>
      </Screen>
    );
  }

  if (phase === 'method') {
    const canAuto = motionSupported();
    return (
      <Screen title={t('title')} onBack={() => setPhase(dangerSign ? 'alert' : 'danger')}>
        <Lead icon="🤔" title={t('method.heading')} speak={`${t('method.heading')} ${t('method.tap')}. ${t('method.tapSub')}`} />
        <button type="button" className="breath-method" onClick={() => setPhase('tapIntro')}>
          <span className="breath-method__icon" aria-hidden="true">
            👆
          </span>
          <span>
            <strong>{t('method.tap')}</strong>
            <span className="breath-method__sub">{t('method.tapSub')}</span>
          </span>
        </button>
        {canAuto && (
          <button type="button" className="breath-method" onClick={() => setPhase('autoIntro')}>
            <span className="breath-method__icon" aria-hidden="true">
              📱
            </span>
            <span>
              <strong>{t('method.auto')}</strong>
              <span className="breath-method__sub">{t('method.autoSub')}</span>
            </span>
          </button>
        )}
      </Screen>
    );
  }

  if (phase === 'tapIntro') {
    const steps = [
      { icon: '😴', text: t('tap.calm') },
      { icon: '👕', text: t('tap.clothes') },
      { icon: '👀', text: t('tap.watch') },
      { icon: '👆', text: t('tap.tap') },
    ];
    return (
      <Screen
        title={t('title')}
        onBack={() => setPhase('method')}
        footer={
          <Button block onClick={() => setPhase('tap')}>
            {t('tap.go')}
          </Button>
        }
      >
        <Lead icon="👀" title={t('tap.heading')} speak={[t('tap.heading'), ...steps.map((s) => s.text)].join('. ')} />
        <BabyIllustration label={t('illu.tap')} />
        <Steps items={steps} />
      </Screen>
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
        <Lead icon="⏱️" title={msg} speak={`${t('done.heading')}. ${msg}${close ? ` ${t('done.close', { limit })}` : ''}`} />
        <p className="breath-bigrate" aria-hidden="true">
          {rate}
          <small>{t('gauge.perMin')}</small>
        </p>
        {counts.length === 1 && needsRecount(rate, age) && <Callout tone="monitor">{t('done.close', { limit })}</Callout>}
        {counts.length === 1 && uneven && <Callout tone="monitor">{t('done.uneven')}</Callout>}
      </Screen>
    );
  }

  if (phase === 'autoIntro') {
    const steps = [
      { icon: '🛏️', text: t('auto.lie') },
      { icon: '📱', text: t('auto.place') },
      { icon: '🤫', text: t('auto.hands') },
      { icon: '👆', text: t('auto.note') },
    ];
    return (
      <Screen
        title={t('title')}
        onBack={() => setPhase('method')}
        footer={
          <Button block onClick={() => void startAuto()}>
            {t('auto.go')}
          </Button>
        }
      >
        <Lead icon="📱" title={t('auto.heading')} speak={[t('auto.heading'), ...steps.map((s) => s.text)].join('. ')} />
        <BabyIllustration phone label={t('illu.auto')} />
        <Steps items={steps} />
      </Screen>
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
        <Lead icon={good ? '📈' : '⚠️'} title={msg} speak={msg} />
        {good && (
          <p className="breath-bigrate" aria-hidden="true">
            {auto.rate}
            <small>{t('gauge.perMin')}</small>
          </p>
        )}
        {auto && auto.waveform.length > 0 && (
          <WaveSnippet values={auto.waveform} label={t('auto.wave')} />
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
      <Lead icon="🫁" title={t('result.heading')} speak={`${summary} ${tri.advice.map((k) => t(k)).join(' ')}`} />
      <Card tone={tri.status}>
        <StatusBadge status={tri.status} />
        <p className="breath-summary">{summary}</p>
      </Card>
      {final && <BreathGauge rate={final.rate} ageMonths={age} />}
      {dangerSign && (
        <Callout tone="urgent" icon="‼">
          <strong>{t('result.signs')}</strong>
          <ul className="breath-signlist">
            {SIGNS.filter((_, i) => signs[i]).map((s) => (
              <li key={s.id}>{t(`danger.${s.id}`)}</li>
            ))}
          </ul>
        </Callout>
      )}
      <ul className="breath-advice">
        {tri.advice.map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ul>
    </Screen>
  );
}

/** Static view of the recorded breathing wave (last 20 s). */
function WaveSnippet({ values, label }: { values: Float64Array; label: string }) {
  const tail = useMemo(() => values.slice(Math.max(0, values.length - 20 * 20)), [values]);
  return <Wave data={tail} height={90} label={label} />;
}
