import { useEffect, useMemo, useRef, useState } from 'react';
import { updatePerson } from '../../../core/store';
import type { ModuleProps } from '../../../core/types';
import { useT } from '../../../i18n';
import { Button, Callout, Card, ChoiceGrid, Screen, StatusBadge, Steps } from '../../../ui';
import { PPG_FS, analysePpg } from '../logic/ppg';
import { triagePulse } from '../logic/triage';
import { FingerIllustration } from './FingerIllustration';
import { PulseGauge } from './PulseResultView';
import { PulseMeasure, type CamError, type Recording } from './PulseMeasure';
import { Lead, Ring, Wave, buzz, useWakeLock } from './shared';
import '../pulse.css';

type Phase = 'intro' | 'age' | 'rest' | 'resting' | 'howto' | 'measure' | 'camFail' | 'symptoms' | 'result';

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
        <Lead icon="❤️" title={t('intro.heading')} speak={`${t('intro.heading')}. ${t('intro.why')} ${t('intro.how')}`} />
        <FingerIllustration label={t('howto.aria')} />
        <p>{t('intro.why')}</p>
        <p>{t('intro.how')}</p>
        <Card>
          <p className="pulse-needs">
            <span aria-hidden="true">📷</span> {t('common:need.camera')} · <span aria-hidden="true">💡</span>{' '}
            {t('common:need.light')} · <span aria-hidden="true">⏱️</span> {t('common:minutes', { n: 1 })}
          </p>
        </Card>
        <p className="pulse-note">{t('intro.note')}</p>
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
        <Lead icon="🪑" title={t('rest.heading')} speak={`${t('rest.heading')} ${t('rest.why')}`} />
        <p>{t('rest.why')}</p>
        <ChoiceGrid
          columns={2}
          options={[
            { value: 'yes', label: `✓ ${t('common:yes')}` },
            { value: 'no', label: `✕ ${t('common:no')}` },
          ]}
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
      { icon: '🪑', text: t('howto.sit') },
      { icon: '☝️', text: t('howto.cover') },
      { icon: '🪶', text: t('howto.gentle') },
      { icon: '🤫', text: t('howto.still') },
      { icon: '🔥', text: t('howto.warm') },
    ];
    return (
      <Screen
        title={t('title')}
        onBack={() => setPhase('rest')}
        footer={
          <Button block onClick={() => setPhase('measure')}>
            {t('howto.go')}
          </Button>
        }
      >
        <Lead icon="☝️" title={t('howto.heading')} speak={[t('howto.heading'), ...steps.map((s) => s.text)].join('. ')} />
        <FingerIllustration label={t('howto.aria')} />
        <Steps items={steps} />
        <p className="pulse-note">{t('howto.privacy')}</p>
      </Screen>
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
          onGiveUp={() => {
            setRec({ samples: [], losses: 0 });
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
        <Lead icon="📷" title={msg} speak={`${t('cam.heading')}. ${msg}`} />
      </Screen>
    );
  }

  if (phase === 'symptoms') {
    return (
      <Screen title={t('sym.heading')}>
        <Lead icon="🩺" title={t('sym.q')} speak={t('sym.q')} />
        <ul className="pulse-symlist">
          <li>
            <span aria-hidden="true">💔</span> {t('sym.chest')}
          </li>
          <li>
            <span aria-hidden="true">😵</span> {t('sym.faint')}
          </li>
          <li>
            <span aria-hidden="true">😮‍💨</span> {t('sym.breath')}
          </li>
        </ul>
        <ChoiceGrid
          columns={2}
          options={[
            { value: 'yes', label: `✓ ${t('common:yes')}` },
            { value: 'no', label: `✕ ${t('common:no')}` },
          ]}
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
      <Lead icon="❤️" title={t('result.heading')} speak={`${summary} ${tri.advice.map((k) => t(k)).join(' ')}`} />
      <Card tone={tri.status}>
        <StatusBadge status={tri.status} />
        {bpm != null && (
          <p className="pulse-bpm" aria-hidden="true">
            {bpm}
            <small>{t('gauge.perMin')}</small>
          </p>
        )}
        <p className="pulse-summary">{summary}</p>
      </Card>
      {bpm != null && <PulseGauge bpm={bpm} lo={range.passLo} hi={range.passHi} mlo={range.monLo} mhi={range.monHi} />}
      {est?.irregular && (
        <Callout tone="refer" icon="〰️">
          {t('result.irrNote')}
        </Callout>
      )}
      {est && est.peaks.length > 2 && tri.status !== 'inconclusive' && (
        <BeatStrip wave={est.waveform} peaks={est.peaks} label={t('result.beats')} />
      )}
      <p className="pulse-quality">{t('result.quality', { q: quality })}</p>
      <ul className="pulse-advice">
        {tri.advice.map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ul>
      <p className="pulse-disclaimer">
        {t('result.limits')}
      </p>
    </Screen>
  );
}

const validYears = (n: number) => Number.isInteger(n) && n >= 1 && n <= 120;

/** Age question (same pattern as the breathing check): baby → months, everyone else → years. */
function AgeStep({ onAge, onBack }: { onAge: (years: number) => void; onBack: () => void }) {
  const t = useT('pulse');
  const [kind, setKind] = useState<'kind' | 'months' | 'years'>('kind');
  const [input, setInput] = useState('');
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
      <Lead icon="🎂" title={q} speak={kind === 'kind' ? `${q} ${t('age.why')}` : q} />
      {kind === 'kind' && (
        <>
          <p>{t('age.why')}</p>
          <ChoiceGrid
            columns={1}
            options={[
              { value: 'baby', label: `👶 ${t('age.baby')}` },
              { value: 'older', label: `🧑 ${t('age.older')}` },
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
            <span>{t('age.label')}</span>
            <input
              className="pulse-input"
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              value={input}
              onChange={(e) => setInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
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
      <Lead icon="🧘" title={t('rest.timer')} speak={t('rest.timer')} />
      <Ring value={(REST_S - left) / REST_S} size={220}>
        <p className="pulse-rest__time" role="timer" aria-label={t('rest.left', { time })}>
          {time}
        </p>
      </Ring>
      <p className="pulse-hint">{t('rest.why')}</p>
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
