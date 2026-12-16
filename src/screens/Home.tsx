import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight, ChevronRight, ClipboardList, Clock, CloudCheck, Eye, Info, MonitorDown, Pencil, Plus, Stethoscope, UserRound, Users } from 'lucide-react';
import { lazy, Suspense, type CSSProperties, type ReactNode } from 'react';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { EXAMPLE, navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { useCurrent, useRegister } from '../core/store';
import { useSpeaking } from '../core/voice';
import type { ScreeningModule, TestResult } from '../core/types';
import { useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { StatusBadge } from '../ui';
import { NEED_ICON, STROKE } from '../ui/icons';
import { ModuleIcon } from '../ui/ModuleIcon';
import { Orb } from '../ui/Orb';
import { InkTheme } from '../ui/theme';
import { startNextPerson } from './actions';
import { joinParts, personParts } from './format';
import { promptInstall, usePwa } from './pwa';

/* Wide screens only, so a phone never loads the QR code library for it. */
const PhoneQr = lazy(() => import('./PhoneQr').then((m) => ({ default: m.PhoneQr })));

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

export function Home() {
  const t = useT();
  const { settings } = useSettings();
  const current = useCurrent();
  const register = useRegister();
  const pwa = usePwa();
  const person = current?.person;
  const results = current?.results ?? {};
  const done = MODULES.filter((m) => results[m.id]).length;
  const parts = person ? personParts(person, t) : [];
  const nextUp = MODULES.find((m) => !results[m.id]);
  const speaking = useSpeaking();
  const wide = useMediaQuery('(min-width: 900px)');

  return (
    <div className="sk-home">
      <InkTheme>
        <section className="sk-hero" aria-labelledby="home-title">
          {/* The orb means one thing: SehatKit is reading aloud. At rest it idles; never in high contrast. */}
          {settings.contrast !== 'high' && <Orb className="sk-hero__orb" active={speaking} background="#0b3b36" />}
          <VStack gap={4} className="sk-hero__copy">
            <Heading level={1} type="display-1" textWrap="balance" className="sk-hero__title" {...({ id: 'home-title' } as object)}>
              {t('tagline')}
            </Heading>
            <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block" className="sk-hero__sub">
              {t('home.sub', { n: MODULES.length })}
            </Text>
            <VStack gap={3} className="sk-hero__cta">
              {nextUp ? (
                <NextUp mod={nextUp} />
              ) : (
                <Button
                  label={t('home.seeResults')}
                  variant="primary"
                  size="lg"
                  width="100%"
                  icon={<ClipboardList {...glyph} />}
                  onClick={() => navigate('/results')}
                />
              )}
              <HStack gap={4} wrap="wrap" className="sk-hero__meta">
                {nextUp && <NeedsMeta mod={nextUp} />}
                {(pwa.offlineReady || !pwa.online) && (
                  <Meta icon={<CloudCheck {...glyph} size={15} />}>{pwa.online ? t('offline.ready') : t('offline.now')}</Meta>
                )}
              </HStack>
            </VStack>
          </VStack>
        </section>
      </InkTheme>

      <VStack gap={6} className="sk-home__rail">
        {settings.chw && (
          <Card variant="muted" padding={4}>
            <VStack gap={3}>
              <HStack gap={2} vAlign="center">
                <Stethoscope {...glyph} />
                <Text type="label">{t('settings.chw')}</Text>
              </HStack>
              <HStack gap={2} wrap="wrap">
                <Button
                  label={t('home.chw.register', { n: register.length })}
                  variant="secondary"
                  icon={<Users {...glyph} />}
                  onClick={() => navigate('/chw')}
                />
                <Button label={t('home.chw.next')} variant="primary" icon={<Plus {...glyph} />} onClick={() => startNextPerson(person?.place)} />
              </HStack>
            </VStack>
          </Card>
        )}

        <ClickableCard label={`${t('home.person.label')}: ${parts.length ? parts.join(', ') : t('home.person.add')}`} onClick={() => navigate('/profile')} padding={4}>
          <HStack gap={3} vAlign="center">
            {person?.name ? (
              <Avatar name={person.name} size="lg" tooltip={false} />
            ) : (
              <span className="sk-person__blank" aria-hidden="true">
                <UserRound size={22} strokeWidth={STROKE} />
              </span>
            )}
            <VStack gap={0.5} className="sk-grow">
              <Text type="supporting" color="secondary">
                {t('home.person.label')}
              </Text>
              <Text type="label" weight="semibold">
                {parts.length ? joinParts(parts) : t('home.person.add')}
              </Text>
            </VStack>
            <span className="sk-person__edit" aria-hidden="true">
              {parts.length ? <Pencil size={18} strokeWidth={STROKE} /> : <Plus size={18} strokeWidth={STROKE} />}
            </span>
          </HStack>
        </ClickableCard>

        <section aria-labelledby="tests-title">
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
              <Heading level={2} {...({ id: 'tests-title' } as object)}>
                {t('home.tests')}
              </Heading>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {t('home.progress', { done, total: MODULES.length })}
              </Text>
            </HStack>
            {/* Six segments, each in its check's status colour: home doubles as a results glance. */}
            <ol className="sk-segments" aria-hidden="true">
              {MODULES.map((m) => (
                <li key={m.id} className="sk-segments__seg" data-status={results[m.id]?.status ?? 'todo'} />
              ))}
            </ol>
            <Card padding={0} className="sk-register">
              <List hasDividers {...({ as: 'ol' } as object)}>
                {MODULES.map((m, i) => (
                  <TestRow key={m.id} mod={m} index={i} result={results[m.id]} />
                ))}
              </List>
            </Card>
          </VStack>
        </section>

        {pwa.canInstall && (
          <Card variant="muted" padding={4}>
            <HStack gap={3} vAlign="center" wrap="wrap">
              <VStack gap={0.5} className="sk-grow">
                <Text type="label">{t('install.title')}</Text>
                <Text type="supporting" color="secondary">
                  {t('install.hint')}
                </Text>
              </VStack>
              <Button label={t('install.button')} variant="secondary" icon={<MonitorDown {...glyph} />} onClick={() => void promptInstall()} />
            </HStack>
          </Card>
        )}

        {wide && (
          <Suspense fallback={null}>
            <PhoneQr />
          </Suspense>
        )}

        <nav aria-label={t('nav.more')}>
          <List edge="flush" hasDividers className="sk-navlist">
            {!wide && (
              <ListItem
                label={<>{t('sample.open')}</>}
                href={`#/r/${EXAMPLE}`}
                startContent={<Eye {...glyph} />}
                endContent={<ChevronRight className="sk-flip" {...glyph} />}
              />
            )}
            <ListItem
              label={<>{t('nav.about')}</>}
              href="#/about"
              startContent={<Info {...glyph} />}
              endContent={<ChevronRight className="sk-flip" {...glyph} />}
            />
            {!settings.chw && register.length > 1 && (
              <ListItem
                label={<>{t('chw.title')}</>}
                href="#/chw"
                startContent={<Users {...glyph} />}
                endContent={<ChevronRight className="sk-flip" {...glyph} />}
              />
            )}
          </List>
        </nav>
      </VStack>

      {done > 0 && done < MODULES.length && (
        <div className="sk-sticky">
          <Button label={t('home.seeResults')} variant="primary" size="lg" width="100%" elevation="med" icon={<ClipboardList {...glyph} />} onClick={() => navigate('/results')} />
        </div>
      )}
    </div>
  );
}

/** Small icon + supporting text pair (time, needs, offline). */
function Meta({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <HStack gap={1} vAlign="center" className="sk-meta">
      {icon}
      <Text type="supporting" color="secondary">
        {children}
      </Text>
    </HStack>
  );
}

/** "4 min · earphones · a helper": what a check takes, in one quiet line. `compact` keeps the needs as icons
 *  (named for screen readers and on hover) so a register row stays one line. */
function NeedsMeta({ mod, compact = false }: { mod: ScreeningModule; compact?: boolean }) {
  const t = useT();
  return (
    <>
      <Meta icon={<Clock size={15} strokeWidth={STROKE} aria-hidden="true" />}>{t('minutes', { n: mod.minutes })}</Meta>
      {mod.needs.map((n) => {
        const Need = NEED_ICON[n];
        const label = t(`need.${n}`);
        return compact ? (
          <span key={n} className="sk-need" title={label}>
            <Need size={15} strokeWidth={STROKE} aria-hidden="true" />
            <span className="sr-only">{label}</span>
          </span>
        ) : (
          <Meta key={n} icon={<Need size={15} strokeWidth={STROKE} aria-hidden="true" />}>
            {label}
          </Meta>
        );
      })}
    </>
  );
}

function NextUp({ mod }: { mod: ScreeningModule }) {
  const t = useT();
  const tm = useT(mod.ns);
  return (
    <Button
      label={`${t('start')}: ${tm(mod.title)}`}
      variant="primary"
      size="lg"
      width="100%"
      icon={<ModuleIcon id={mod.id} size={20} />}
      endContent={<ArrowRight className="sk-flip" {...glyph} />}
      onClick={() => navigate(`/test/${mod.id}`)}
    />
  );
}

/** One ruled register row per check: glyph and name, then what it takes or, once done, its stamp. */
function TestRow({ mod, index, result }: { mod: ScreeningModule; index: number; result?: TestResult }) {
  const t = useT(mod.ns);
  const title = t(mod.title);
  return (
    <ListItem
      label={
        <Text type="label" weight="semibold" {...({ className: 'sk-row__title' } as object)}>
          {title}
        </Text>
      }
      description={
        <HStack gap={3} wrap="wrap" vAlign="center" className="sk-row__meta">
          {result ? <StatusBadge status={result.status} /> : <NeedsMeta mod={mod} compact />}
        </HStack>
      }
      onClick={() => navigate(`/test/${mod.id}`)}
      startContent={
        <span className="sk-tile-icon" aria-hidden="true" style={{ '--i': index } as CSSProperties}>
          <ModuleIcon id={mod.id} size={22} />
        </span>
      }
      endContent={<ChevronRight className="sk-flip sk-row__chev" {...glyph} />}
    />
  );
}
