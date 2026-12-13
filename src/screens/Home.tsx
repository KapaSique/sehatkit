import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight, ChevronRight, ClipboardList, Clock, CloudCheck, Info, MonitorDown, Pencil, Plus, Stethoscope, UserRound, Users } from 'lucide-react';
import { navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { useCurrent, useRegister } from '../core/store';
import type { ScreeningModule, TestResult } from '../core/types';
import { useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { StatusBadge } from '../ui';
import { MODULE_TINT, ModuleIcon, NEED_ICON, STROKE } from '../ui/icons';
import { Orb } from '../ui/Orb';
import { InkTheme } from '../ui/theme';
import { startNextPerson } from './actions';
import { personParts } from './format';
import { promptInstall, usePwa } from './pwa';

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
  const totalMinutes = MODULES.reduce((sum, m) => sum + m.minutes, 0);

  return (
    <div className="sk-home">
      <InkTheme>
        <section className="sk-hero" aria-labelledby="home-title">
          <Orb className="sk-hero__orb" />
          <VStack gap={3} className="sk-hero__copy">
            <Text type="label" color="accent" className="sk-hero__kicker">
              {person?.name ? t('home.helloName', { name: person.name }) : t('home.hello')}
            </Text>
            <Heading level={1} type="display-1" textWrap="balance" className="sk-hero__title" {...({ id: 'home-title' } as object)}>
              {t('tagline')}
            </Heading>
            <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block">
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
                <Meta icon={<Clock {...glyph} size={15} />}>{t('minutes', { n: totalMinutes })}</Meta>
                <Meta icon={<CloudCheck {...glyph} size={15} />}>{pwa.online ? t('offline.ready') : t('offline.now')}</Meta>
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
                {parts.length ? parts.join(' · ') : t('home.person.add')}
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
            <ProgressBar label={t('home.progress', { done, total: MODULES.length })} isLabelHidden value={done} max={MODULES.length} variant={done === MODULES.length ? 'success' : 'accent'} />
            <Grid columns={{ minWidth: 260, max: 2 }} gap={3} {...({ as: 'ol', className: 'sk-tests' } as object)}>
              {MODULES.map((m, i) => (
                <li key={m.id} className="sk-tests__item" style={{ '--i': i } as React.CSSProperties}>
                  <TestCard mod={m} index={i} result={results[m.id]} />
                </li>
              ))}
            </Grid>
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

        <nav aria-label={t('nav.more')}>
          <List edge="flush" hasDividers>
            <ListItem
              label={t('nav.about')}
              href="#/about"
              startContent={<Info {...glyph} />}
              endContent={<ChevronRight className="sk-flip" {...glyph} />}
            />
            {!settings.chw && register.length > 1 && (
              <ListItem
                label={t('chw.title')}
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
function Meta({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <HStack gap={1} vAlign="center" className="sk-meta">
      {icon}
      <Text type="supporting" color="secondary">
        {children}
      </Text>
    </HStack>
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
      endContent={<ArrowRight className="sk-flip" {...glyph} />}
      onClick={() => navigate(`/test/${mod.id}`)}
    />
  );
}

function TestCard({ mod, index, result }: { mod: ScreeningModule; index: number; result?: TestResult }) {
  const t = useT(mod.ns);
  const title = t(mod.title);
  return (
    <ClickableCard label={title} onClick={() => navigate(`/test/${mod.id}`)} padding={4} height="100%">
      <VStack gap={3} height="100%">
        <HStack hAlign="between" vAlign="start" gap={2}>
          <span className={`sk-tile-icon sk-tile-icon--${MODULE_TINT[mod.id]}`} aria-hidden="true">
            <ModuleIcon id={mod.id} size={24} />
          </span>
          {result ? (
            <StatusBadge status={result.status} />
          ) : (
            <Text type="supporting" color="secondary" hasTabularNumbers className="sk-tile-num">
              {String(index + 1).padStart(2, '0')}
            </Text>
          )}
        </HStack>
        <VStack gap={1} className="sk-grow">
          <Heading level={3} textWrap="balance">
            {title}
          </Heading>
          <Text color="secondary" textWrap="pretty" display="block">
            {t(mod.blurb)}
          </Text>
        </VStack>
        <HStack gap={3} wrap="wrap" className="sk-tile-meta">
          <Meta icon={<Clock size={14} strokeWidth={STROKE} aria-hidden="true" />}>{t('common:minutes', { n: mod.minutes })}</Meta>
          {mod.needs.map((n) => {
            const Need = NEED_ICON[n];
            return (
              <Meta key={n} icon={<Need size={14} strokeWidth={STROKE} aria-hidden="true" />}>
                {t(`common:need.${n}`)}
              </Meta>
            );
          })}
        </HStack>
      </VStack>
    </ClickableCard>
  );
}
