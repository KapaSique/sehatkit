import { useState, type CSSProperties } from 'react';
import { navigate } from '../core/router';
import { useSettings } from '../core/settings';
import type { Lang } from '../core/types';
import { speak, useSpeak, useSpeakOnChange } from '../core/voice';
import { translate, useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Button, SpeakButton } from '../ui';
import { Icon, LanguageList, LogoMark } from './parts';

/**
 * First run: language → what it does → privacy → screening-not-diagnosis → who is using it.
 * Every slide is read aloud (voice guidance) for people who cannot read well.
 */
const SLIDES = ['what', 'privacy', 'screen'] as const;
const TOTAL = SLIDES.length + 2;

export function Onboarding() {
  const t = useT();
  const { settings, update } = useSettings();
  const [step, setStep] = useState(0);
  const say = useSpeak();

  const finish = (chw: boolean) => {
    update({ chw, onboarded: true });
    navigate(chw ? '/chw' : '/');
  };

  const pickLang = (lang: Lang) => {
    update({ lang });
    if (settings.voice) speak(translate(lang, 'common', 'onb.hello'), lang);
  };

  const slide = step >= 1 && step <= SLIDES.length ? SLIDES[step - 1] : null;
  const spoken =
    step === 0 ? undefined : slide ? `${t(`onb.${slide}.title`)}. ${t(`onb.${slide}.text`)}` : t('onb.role.title');
  useSpeakOnChange(spoken);

  return (
    <section className="sk-onb" aria-roledescription="carousel">
      <div className="sk-onb__top">
        <Dots step={step} label={t('onb.step', { n: step + 1, total: TOTAL })} />
        {step > 0 && step <= SLIDES.length && (
          <button type="button" className="sk-linkbtn" onClick={() => setStep(SLIDES.length + 1)}>
            {t('skip')}
          </button>
        )}
      </div>

      {step === 0 && (
        <div className="sk-onb__slide">
          <div className="sk-onb__hero">
            <LogoMark size={72} />
            <p className="sk-onb__brand">SehatKit</p>
          </div>
          <h1 className="sk-onb__title">{t('onb.lang.title')}</h1>
          <LanguageList value={settings.lang} onPick={pickLang} />
        </div>
      )}

      {slide && (
        <div className="sk-onb__slide" key={slide}>
          <Illustration kind={slide} />
          <div className="sk-onb__copy">
            <h1 className="sk-onb__title">{t(`onb.${slide}.title`)}</h1>
            <p className="sk-onb__text">{t(`onb.${slide}.text`)}</p>
            {spoken && <SpeakButton label={t('listen')} onSpeak={() => say(spoken)} />}
          </div>
        </div>
      )}

      {step === SLIDES.length + 1 && (
        <div className="sk-onb__slide">
          <h1 className="sk-onb__title">{t('onb.role.title')}</h1>
          <div className="sk-roles">
            <button type="button" className="sk-role" onClick={() => finish(false)}>
              <span className="sk-role__icon" aria-hidden="true">👨‍👩‍👧</span>
              <span className="sk-role__text">
                <span className="sk-role__title">{t('onb.role.self')}</span>
                <span className="sk-role__hint">{t('onb.role.selfHint')}</span>
              </span>
              <Icon name="chevron" />
            </button>
            <button type="button" className="sk-role" onClick={() => finish(true)}>
              <span className="sk-role__icon" aria-hidden="true">🩺</span>
              <span className="sk-role__text">
                <span className="sk-role__title">{t('onb.role.chw')}</span>
                <span className="sk-role__hint">{t('onb.role.chwHint')}</span>
              </span>
              <Icon name="chevron" />
            </button>
          </div>
          <p className="sk-muted sk-center">{t('onb.role.later')}</p>
        </div>
      )}

      <div className="sk-onb__nav">
        {step > 0 && (
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            <span className="sk-flip" aria-hidden="true">←</span> {t('back')}
          </Button>
        )}
        {step <= SLIDES.length && (
          <Button className="sk-onb__next" onClick={() => setStep(step + 1)}>
            {t(step === 0 ? 'continue' : 'next')} <span className="sk-flip" aria-hidden="true">→</span>
          </Button>
        )}
      </div>
    </section>
  );
}

function Dots({ step, label }: { step: number; label: string }) {
  return (
    <div className="sk-dots" role="img" aria-label={label}>
      {Array.from({ length: TOTAL }, (_, i) => (
        <span key={i} className={`sk-dots__dot ${i === step ? 'is-on' : ''} ${i < step ? 'is-done' : ''}`} />
      ))}
    </div>
  );
}

function Illustration({ kind }: { kind: (typeof SLIDES)[number] }) {
  const t = useT();
  if (kind === 'what') {
    return (
      <ul className="sk-onb__tests" aria-label={t('home.tests')}>
        {MODULES.map((m, i) => (
          <li key={m.id} className="sk-onb__test" style={{ '--i': i } as CSSProperties}>
            <span className="sk-onb__testicon" aria-hidden="true">{m.icon}</span>
            <span>{t(`${m.ns}:${m.title}`)}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (kind === 'privacy') {
    return (
      <div className="sk-onb__art" aria-hidden="true">
        <svg viewBox="0 0 200 150" width="220" height="165">
          <circle cx="100" cy="75" r="68" className="sk-art__halo" />
          <rect x="70" y="22" width="60" height="106" rx="12" className="sk-art__phone" />
          <rect x="77" y="34" width="46" height="80" rx="5" className="sk-art__screen" />
          <path d="M100 52l16 6v12c0 11-7 18-16 22-9-4-16-11-16-22V58z" className="sk-art__shield" />
          <path d="m93 72 5 5 9-10" className="sk-art__tick" />
          <path d="M150 36c8 0 13 5 13 11 6 0 10 4 10 9s-4 9-10 9h-26c-6 0-10-4-10-9s4-8 9-8c1-7 7-12 14-12z" className="sk-art__cloud" />
          <path d="M138 30l34 40" className="sk-art__strike" />
        </svg>
      </div>
    );
  }
  return (
    <div className="sk-onb__flow" aria-hidden="true">
      <span className="sk-onb__bubble">📱</span>
      <span className="sk-onb__arrow sk-flip">➜</span>
      <span className="sk-onb__bubble">🧑‍⚕️</span>
    </div>
  );
}
