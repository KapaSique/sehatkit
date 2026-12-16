import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CloudOff,
  Eye,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserRoundX,
  Users,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { EXAMPLE, navigate } from '../core/router';
import { useSettings } from '../core/settings';
import type { Lang } from '../core/types';
import { speak, useSpeak, useSpeakOnChange } from '../core/voice';
import { translate, useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { STROKE } from '../ui/icons';
import { ModuleIcon } from '../ui/ModuleIcon';
import { Orb } from '../ui/Orb';
import { InkTheme } from '../ui/theme';
import { useStepFocus } from '../ui/useStepFocus';
import { LanguageList } from './LanguageList';
import { LogoMark } from './LogoMark';
import { useChangeLang } from './useChangeLang';
import './shell.css';

/**
 * First run: language → what it does → privacy → screening-not-diagnosis → who is using it.
 * Every slide is read aloud (voice guidance) for people who cannot read well.
 */
const SLIDES = ['what', 'privacy', 'screen'] as const;
const TOTAL = SLIDES.length + 2;

const glyph = { size: 20, strokeWidth: STROKE, 'aria-hidden': true } as const;

export function Onboarding() {
  const t = useT();
  const { settings, update } = useSettings();
  const [step, setStep] = useState(0);
  // Short phones need the room for the languages: there the sample result comes after the list, not in the sticky bar.
  const roomy = useMediaQuery('(min-width: 1024px), (min-height: 780px)');
  useStepFocus(step);
  const say = useSpeak();

  const finish = (chw: boolean) => {
    update({ chw, onboarded: true });
    navigate(chw ? '/chw' : '/');
  };

  const changeLang = useChangeLang();
  const pickLang = async (lang: Lang) => {
    if ((await changeLang(lang)) && settings.voice) speak(translate(lang, 'common', 'onb.hello'), lang);
  };

  const slide = step >= 1 && step <= SLIDES.length ? SLIDES[step - 1] : null;
  const isRole = step === SLIDES.length + 1;
  const spoken = step === 0 ? undefined : slide ? `${t(`onb.${slide}.title`)}. ${t(`onb.${slide}.text`)}` : t('onb.role.title');
  useSpeakOnChange(spoken);

  // First step only: what the checks give, before setting anything up. Back from there leads here again.
  const sample = step === 0 && (
    <Button label={t('sample.open')} variant="ghost" size="md" icon={<Eye {...glyph} size={18} />} onClick={() => navigate(`/r/${EXAMPLE}`)} />
  );

  return (
    <section className={`sk-ob ${step === 0 ? 'sk-ob--lang' : ''}`}>
      <InkTheme>
        {step === 0 ? (
          <WelcomeStage hasOrb={settings.contrast !== 'high'}>
            <VStack gap={3}>
              <HStack gap={2} vAlign="center">
                <Wordmark />
              </HStack>
              <Heading level={1} type="display-1" textWrap="balance" className="sk-ob__tagline">
                {t('tagline')}
              </Heading>
            </VStack>
          </WelcomeStage>
        ) : (
          <div className="sk-ob__stage" key={step}>
            <Art kind={slide ?? 'role'} />
            <span className="sk-ob__mark" aria-hidden="true">
              <Wordmark />
            </span>
          </div>
        )}
      </InkTheme>

      <div className="sk-ob__panel">
        <div className="sk-ob__top">
          <Meter step={step} label={t('onb.step', { n: step + 1, total: TOTAL })} />
          {step > 0 && step <= SLIDES.length && (
            <Button label={t('skip')} variant="ghost" size="lg" onClick={() => setStep(SLIDES.length + 1)} />
          )}
        </div>

        {step === 0 && (
          <div className="sk-ob__body">
            <Heading level={2} className="sk-ob__title" textWrap="balance">
              {t('onb.lang.title')}
            </Heading>
            <LanguageList value={settings.lang} onPick={(lang) => void pickLang(lang)} />
          </div>
        )}

        {slide && (
          <div className="sk-ob__body" key={slide}>
            <VStack gap={3}>
              <Heading level={1} className="sk-ob__title" textWrap="balance">
                {t(`onb.${slide}.title`)}
              </Heading>
              <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block">
                {t(`onb.${slide}.text`)}
              </Text>
            </VStack>
            {slide === 'what' && <CheckList />}
            {spoken && (
              <span>
                <Button label={t('listen')} variant="secondary" size="lg" icon={<Volume2 {...glyph} />} onClick={() => say(spoken)} />
              </span>
            )}
          </div>
        )}

        {isRole && (
          <div className="sk-ob__body">
            <Heading level={1} className="sk-ob__title" textWrap="balance">
              {t('onb.role.title')}
            </Heading>
            <div className="sk-ob__roles">
              <Role
                icon={<Users {...glyph} size={24} />}
                title={t('onb.role.self')}
                hint={t('onb.role.selfHint')}
                onPick={() => finish(false)}
              />
              <Role
                icon={<Stethoscope {...glyph} size={24} />}
                title={t('onb.role.chw')}
                hint={t('onb.role.chwHint')}
                onPick={() => finish(true)}
              />
            </div>
            <Text type="supporting" color="secondary" display="block" textWrap="pretty">
              {t('onb.role.later')}
            </Text>
          </div>
        )}

        <div className={`sk-ob__nav ${isRole ? 'sk-ob__nav--back' : ''} ${step === 0 ? 'sk-ob__nav--start' : ''}`}>
          {step > 0 && (
            <Button
              label={t('back')}
              variant="secondary"
              size="lg"
              icon={<ArrowLeft className="sk-flip" {...glyph} size={18} />}
              onClick={() => setStep(step - 1)}
            />
          )}
          {step <= SLIDES.length && (
            <Button
              label={t(step === 0 ? 'continue' : 'next')}
              variant="primary"
              size="lg"
              endContent={<ArrowRight className="sk-flip" {...glyph} size={18} />}
              onClick={() => setStep(step + 1)}
            />
          )}
          {roomy && sample}
        </div>
        {!roomy && sample}
      </div>
    </section>
  );
}

/**
 * The welcome stage. The orb idles in its inline-end top corner (never behind the words, never in high contrast);
 * its shader blends into the ink surface, so it is handed the surface colour read from the theme token.
 */
function WelcomeStage({ hasOrb, children }: { hasOrb: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState('');
  useLayoutEffect(() => {
    if (ref.current) setInk(getComputedStyle(ref.current).getPropertyValue('--color-background-body').trim());
  }, []);
  return (
    <div ref={ref} className={`sk-ob__stage sk-ob__stage--welcome ${hasOrb ? '' : 'sk-ob__stage--plain'}`}>
      {hasOrb && ink && <Orb className="sk-ob__orb" background={ink} />}
      {children}
    </div>
  );
}

function Wordmark() {
  return (
    <>
      <LogoMark size={28} />
      <Text type="large" className="sk-ob__word">
        Sehat<span className="sk-ob__word-kit">Kit</span>
      </Text>
    </>
  );
}

/** Where you are in the five steps: a short bar per step (the current one longer) and "2 / 5". */
function Meter({ step, label }: { step: number; label: string }) {
  return (
    <div className="sk-ob__meter" role="img" aria-label={label}>
      <span className="sk-ob__bars">
        {Array.from({ length: TOTAL }, (_, i) => (
          <span key={i} className={`sk-ob__bar ${i === step ? 'is-on' : ''} ${i < step ? 'is-done' : ''}`} />
        ))}
      </span>
      <Text type="supporting" className="sk-ob__count" hasTabularNumbers {...({ dir: 'ltr' } as object)}>
        {step + 1} / {TOTAL}
      </Text>
    </div>
  );
}

/** The six checks, named, under the "what it does" slide. */
function CheckList() {
  const t = useT();
  return (
    <ul className="sk-ob__checks" aria-label={t('home.tests')}>
      {MODULES.map((m, i) => (
        <li key={m.id} className="sk-ob__check" style={{ '--i': i } as CSSProperties}>
          <span className="sk-shico" aria-hidden="true">
            <ModuleIcon id={m.id} size={18} />
          </span>
          <Text type="supporting" weight="medium" textWrap="pretty">
            {t(`${m.ns}:${m.title}`)}
          </Text>
        </li>
      ))}
    </ul>
  );
}

function Role({ icon, title, hint, onPick }: { icon: React.ReactNode; title: string; hint: string; onPick: () => void }) {
  return (
    <ClickableCard label={`${title}. ${hint}`} onClick={onPick} padding={4}>
      <HStack gap={3} vAlign="center">
        <span className="sk-shico sk-shico--lg" aria-hidden="true">
          {icon}
        </span>
        <VStack gap={0.5} className="sk-grow">
          <Text type="label" weight="semibold">
            {title}
          </Text>
          <Text type="supporting" color="secondary" textWrap="pretty">
            {hint}
          </Text>
        </VStack>
        <ChevronRight className="sk-flip sk-meta" {...glyph} />
      </HStack>
    </ClickableCard>
  );
}

/** Line drawings for the ink stage, built from the app's own glyphs. Decorative: the words carry the meaning. */
function Art({ kind }: { kind: (typeof SLIDES)[number] | 'role' }) {
  if (kind === 'what') {
    return (
      <div className="sk-art" aria-hidden="true">
        <ul className="sk-art__ring">
          <li className="sk-art__center">
            <LogoMark size={56} />
          </li>
          {MODULES.map((m, i) => (
            <li key={m.id} className="sk-art__node" style={{ '--i': i } as CSSProperties}>
              <ModuleIcon id={m.id} size={22} />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (kind === 'privacy') {
    return (
      <div className="sk-art" aria-hidden="true">
        <span className="sk-art__node sk-art__node--hero">
          <ShieldCheck size={40} strokeWidth={STROKE} />
        </span>
        <span className="sk-art__orbit">
          <span className="sk-art__node sk-art__node--off">
            <UserRoundX size={22} strokeWidth={STROKE} />
          </span>
          <span className="sk-art__node sk-art__node--off">
            <WifiOff size={22} strokeWidth={STROKE} />
          </span>
          <span className="sk-art__node sk-art__node--off">
            <CloudOff size={22} strokeWidth={STROKE} />
          </span>
        </span>
      </div>
    );
  }
  if (kind === 'screen') {
    return (
      <div className="sk-art" aria-hidden="true">
        <span className="sk-art__row">
          <span className="sk-art__node sk-art__node--hero">
            <Smartphone size={36} strokeWidth={STROKE} />
          </span>
          <span className="sk-art__path" />
          <ArrowRight className="sk-flip sk-art__arrow" size={22} strokeWidth={STROKE} />
          <span className="sk-art__node sk-art__node--hero">
            <Stethoscope size={36} strokeWidth={STROKE} />
          </span>
        </span>
      </div>
    );
  }
  return (
    <div className="sk-art" aria-hidden="true">
      <span className="sk-art__row">
        <span className="sk-art__node sk-art__node--hero">
          <Users size={36} strokeWidth={STROKE} />
        </span>
        <span className="sk-art__path" />
        <LogoMark size={36} />
        <span className="sk-art__path" />
        <span className="sk-art__node sk-art__node--hero">
          <Stethoscope size={36} strokeWidth={STROKE} />
        </span>
      </span>
    </div>
  );
}
