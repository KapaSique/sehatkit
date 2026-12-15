import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Check, ListChecks, Lock, QrCode, ShieldCheck, Smartphone, TriangleAlert, UserRoundPlus } from 'lucide-react';
import { useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Callout, Screen } from '../ui';
import { STROKE } from '../ui/icons';
import { ModuleIcon } from '../ui/ModuleIcon';
import { InkTheme } from '../ui/theme';
import { LogoMark } from './LogoMark';
import './shell.css';

/** How it works, the evidence behind each check, privacy and limits — in plain words. */
const SCIENCE: Record<string, string> = {
  vision: 'about.sci.vision',
  near: 'about.sci.near',
  hearing: 'about.sci.hearing',
  color: 'about.sci.color',
  breath: 'about.sci.breath',
  pulse: 'about.sci.pulse',
};

const glyph = { size: 20, strokeWidth: STROKE, 'aria-hidden': true } as const;

const HOW = [
  { key: 'about.how.1', Icon: UserRoundPlus },
  { key: 'about.how.2', Icon: Smartphone },
  { key: 'about.how.3', Icon: ListChecks },
  { key: 'about.how.4', Icon: QrCode },
] as const;

export function About() {
  const t = useT();
  return (
    <Screen title={t('about.title')} back="/">
      <div className="sk-ab">
        <div className="sk-ab__lede">
          <Text type="large" weight="normal" textWrap="pretty" display="block" as="p">
            {t('about.intro')}
          </Text>
        </div>

        <Section id="ab-how" title={t('about.how.title')}>
          <Card padding={4}>
            <ol className="sk-ab__list">
              {HOW.map(({ key, Icon }) => (
                <li key={key}>
                  <span className="sk-shico" aria-hidden="true">
                    <Icon {...glyph} />
                  </span>
                  <span className="sk-ab__item">
                    <Text textWrap="pretty" display="block">
                      {t(key)}
                    </Text>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </Section>

        <Section id="ab-sci" title={t('about.sci.title')}>
          <Card padding={4}>
            <ul className="sk-ab__list" role="list">
              {MODULES.map((m) => (
                <li key={m.id}>
                  <span className="sk-shico" aria-hidden="true">
                    <ModuleIcon id={m.id} size={20} />
                  </span>
                  <span className="sk-ab__item">
                    <Heading level={3}>{t(`${m.ns}:${m.title}`)}</Heading>
                    <Text color="secondary" textWrap="pretty" display="block" as="p">
                      {t(SCIENCE[m.id] ?? 'about.sci.generic')}
                    </Text>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Callout icon={<ShieldCheck {...glyph} />}>
            <Text textWrap="pretty" display="block" as="p">
              {t('about.sci.triage')}
            </Text>
          </Callout>
        </Section>

        <Section
          id="ab-priv"
         
          title={
            <>
              <Lock {...glyph} className="sk-ab__titleicon" />
              {t('about.privacy.title')}
            </>
          }
        >
          <Card padding={4}>
            <Ticks items={[t('about.privacy.1'), t('about.privacy.2'), t('about.privacy.3'), t('about.privacy.4')]} />
          </Card>
        </Section>

        <Section id="ab-lim" title={t('about.limits.title')}>
          <Card padding={4} {...({ className: 'sk-ab__limits' } as object)}>
            <Ticks icon={<TriangleAlert size={14} strokeWidth={2} />} items={[t('about.limits.1'), t('about.limits.2'), t('about.limits.3')]} />
          </Card>
        </Section>

        <InkTheme>
          <section className="sk-ab__open" aria-labelledby="ab-open">
            <HStack gap={3} vAlign="center">
              <LogoMark size={36} />
              <Heading level={2} id="ab-open" className="sk-ab__title">
                {t('about.open.title')}
              </Heading>
            </HStack>
            <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block" as="p">
              {t('about.open.text')}
            </Text>
          </section>
        </InkTheme>
      </div>
    </Screen>
  );
}

/** A section: its heading, then its content. */
function Section({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section className="sk-ab__section" aria-labelledby={id}>
      <Heading level={2} id={id} className="sk-ab__title">
        {title}
      </Heading>
      <VStack gap={3}>{children}</VStack>
    </section>
  );
}

function Ticks({ items, icon }: { items: string[]; icon?: ReactNode }) {
  return (
    <ul className="sk-ab__ticks">
      {items.map((text) => (
        <li key={text}>
          <span className="sk-ab__tick" aria-hidden="true">
            {icon ?? <Check size={14} strokeWidth={2.25} />}
          </span>
          <Text textWrap="pretty" display="block">
            {text}
          </Text>
        </li>
      ))}
    </ul>
  );
}
