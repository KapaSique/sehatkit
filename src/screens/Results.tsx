import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Heading } from '@astryxdesign/core/Heading';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight, Check, ClipboardList, Eye, ListChecks, Plus, QrCode, RotateCcw, UserRound, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EXAMPLE, getQuery, navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { useCurrent } from '../core/store';
import { useSpeak, useSpeakOnChange } from '../core/voice';
import type { ScreeningModule, Status, TestId, TestResult } from '../core/types';
import { translate, useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Screen, StatusBadge } from '../ui';
import { STATUS_ICON, STROKE } from '../ui/icons';
import { startNextPerson } from './actions';
import { formatDate, joinParts, metricRows, personParts } from './format';
import { CheckGlyph, Figures } from './referral/ReferralRows';
import { overallVerdict, type Verdict } from './triage';
import './results.css';

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

/** Results of the current screening: overall next step first, then one row per test. */
export function Results() {
  const t = useT();
  const { settings } = useSettings();
  const current = useCurrent();
  const just = getQuery().get('just');
  const [announce, setAnnounce] = useState('');

  const done = MODULES.flatMap((m) => {
    const r = current?.results[m.id];
    return r ? [{ mod: m, r }] : [];
  });
  const todo = MODULES.filter((m) => !current?.results[m.id]);
  const verdict = overallVerdict(done.map((d) => d.r), MODULES.length);
  const attention = done.filter((d) => d.r.status !== 'pass');

  // Announce the result that was just saved (after mount, so screen readers pick up the change).
  const justDone = done.find((d) => d.mod.id === just);
  const justText = justDone ? t('results.saved', { test: t(`${justDone.mod.ns}:${justDone.mod.title}`), status: t(`status.${justDone.r.status}`) }) : '';
  useEffect(() => {
    if (!justText) return;
    const id = setTimeout(() => {
      setAnnounce(justText);
      document.getElementById(`result-${just}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 450);
    return () => clearTimeout(id);
  }, [justText, just]);

  const person = current?.person;
  const parts = person ? personParts(person, t) : [];

  // The verdict is read aloud (when voice guidance is on), and can be repeated.
  const say = useSpeak();
  const verdictText = verdict ? [`${t(verdict.title)}.`, ...verdict.lines.map((l) => t(l.key, l.params))].join(' ') : '';
  useSpeakOnChange(verdictText);

  return (
    <Screen
      title={t('results.title')}
      back="/"
      footer={
        done.length > 0 && (
          <>
            <Button label={t('results.card')} variant="primary" size="lg" width="100%" icon={<QrCode {...glyph} />} onClick={() => navigate('/card')} />
            {settings.chw ? (
              <Button
                label={t('home.chw.next')}
                variant="secondary"
                size="lg"
                width="100%"
                icon={<Plus {...glyph} />}
                onClick={() => startNextPerson(current?.person.place)}
              />
            ) : (
              todo.length > 0 && (
                <Button
                  label={t('results.more')}
                  variant="secondary"
                  size="lg"
                  width="100%"
                  endContent={<ArrowRight className="sk-flip" {...glyph} />}
                  onClick={() => navigate('/')}
                />
              )
            )}
          </>
        )
      }
    >
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      {parts.length > 0 && <PersonLine name={person?.name} parts={parts} />}

      {verdict ? (
        <OverallBanner
          verdict={verdict}
          done={done.length}
          attention={attention.map((a) => ({ id: a.mod.id, title: t(`${a.mod.ns}:${a.mod.title}`), status: a.r.status }))}
          onSpeak={settings.voice ? () => say(verdictText) : undefined}
        />
      ) : (
        <VStack gap={2} hAlign="center" className="sk-void">
          <span className="sk-glyph" aria-hidden="true">
            <ClipboardList size={26} strokeWidth={STROKE} />
          </span>
          <Heading level={2}>{t('results.empty')}</Heading>
          <Text color="secondary" textWrap="pretty">
            {t('results.emptyHint')}
          </Text>
          <Button label={t('sample.open')} variant="secondary" icon={<Eye {...glyph} />} onClick={() => navigate(`/r/${EXAMPLE}`)} />
        </VStack>
      )}

      {done.length > 0 && (
        <VStack as="section" gap={3} {...({ 'aria-labelledby': 'res-done' } as object)}>
          <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap" className="sk-sechead">
            <Heading level={2} {...({ id: 'res-done' } as object)}>
              {t('results.each')}
            </Heading>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {t('home.progress', { done: done.length, total: MODULES.length })}
            </Text>
          </HStack>
          <Card padding={0}>
            {done.map(({ mod, r }) => (
              <CheckRow key={mod.id} mod={mod} r={r} highlight={mod.id === just} />
            ))}
          </Card>
        </VStack>
      )}

      {todo.length > 0 && (
        <VStack as="section" gap={3} {...({ 'aria-labelledby': 'res-todo' } as object)}>
          <Heading level={2} className="sk-sechead" {...({ id: 'res-todo' } as object)}>
            {t('results.notDone')}
          </Heading>
          <Card padding={2}>
            <List hasDividers className="sk-todo">
              {todo.map((m) => (
                <TodoRow key={m.id} mod={m} />
              ))}
            </List>
          </Card>
        </VStack>
      )}
    </Screen>
  );
}

/** "Amina Yusuf / 52 years · Female · Camp 4" with an initials avatar. */
export function PersonLine({ name, parts, meta }: { name?: string; parts: string[]; meta?: React.ReactNode }) {
  const rest = name ? parts.slice(1) : parts;
  return (
    <HStack gap={3} vAlign="center" className="sk-masthead">
      {name ? (
        <Avatar name={name} size="lg" tooltip={false} />
      ) : (
        <span className="sk-person__blank" aria-hidden="true">
          <UserRound size={22} strokeWidth={STROKE} />
        </span>
      )}
      <VStack gap={0.5} className="sk-grow">
        {name && (
          <Text type="large" weight="semibold" textWrap="balance">
            {name}
          </Text>
        )}
        {rest.length > 0 && (
          <Text color="secondary" textWrap="pretty">
            {joinParts(rest)}
          </Text>
        )}
        {meta}
      </VStack>
    </HStack>
  );
}

/** Overall verdict: the heading is the action, in the status colour, with the status icon and word. */
export function OverallBanner({
  verdict,
  done,
  attention,
  headingLevel = 2,
  onSpeak,
}: {
  verdict: Verdict;
  /** Number of checks with a result. */
  done: number;
  attention: { id: TestId; title: string; status: Status }[];
  headingLevel?: 2 | 3;
  /** Shows a read-aloud button (plain, no orb: the orb never appears on results). */
  onSpeak?: () => void;
}) {
  const t = useT();
  const { status, partial } = verdict;
  const Glyph = partial ? ListChecks : STATUS_ICON[status];
  return (
    <section className={`sk-verdict sk-tone--${status}`} aria-labelledby="verdict-title">
      <VStack gap={2} className="sk-verdict__band">
        <HStack gap={2} vAlign="center">
          <Glyph size={20} strokeWidth={2.25} aria-hidden="true" />
          <Text type="label" weight="semibold">
            {partial ? t('home.progress', { done, total: MODULES.length }) : t(`status.${status}`)}
          </Text>
        </HStack>
        <Heading level={headingLevel} type="display-3" textWrap="balance" className="sk-verdict__title" {...({ id: 'verdict-title' } as object)}>
          {t(verdict.title)}
        </Heading>
      </VStack>
      <VStack gap={4} className="sk-verdict__body">
        <HStack gap={3} vAlign="start">
          <VStack gap={2} className="sk-grow">
            {verdict.lines.map((l) => (
              <Text key={l.key} type="large" weight="normal" textWrap="pretty" display="block">
                {t(l.key, l.params)}
              </Text>
            ))}
          </VStack>
          {onSpeak && (
            <IconButton label={t('listen')} tooltip={t('listen')} variant="secondary" size="lg" icon={<Volume2 size={20} strokeWidth={STROKE} aria-hidden="true" />} onClick={onSpeak} />
          )}
        </HStack>
        {attention.length > 0 && (
          <VStack gap={1} className="sk-verdict__attn">
            <Text type="supporting" color="secondary" weight="semibold">
              {t('results.attention')}
            </Text>
            <List edge="flush" density="compact" {...({ 'aria-label': t('results.attention') } as object)}>
              {attention.map((a) => (
                <ListItem
                  key={a.id}
                  label={<Text type="label">{a.title}</Text>}
                  description={<StatusBadge status={a.status} />}
                  startContent={<CheckGlyph id={a.id} size={18} />}
                />
              ))}
            </List>
          </VStack>
        )}
      </VStack>
    </section>
  );
}

function CheckRow({ mod, r, highlight }: { mod: ScreeningModule; r: TestResult; highlight: boolean }) {
  const t = useT(mod.ns);
  const lang = useSettings().settings.lang;
  const View = mod.ResultView;
  const metrics = metricRows(lang, mod.ns, r.metrics, mod, r.status);
  const advice = r.advice ?? [];
  const again = r.status === 'inconclusive';
  const redo = (
    <Button
      label={t('common:results.redo')}
      variant={again ? 'secondary' : 'ghost'}
      size="md"
      icon={<RotateCcw className="sk-flip" {...glyph} />}
      onClick={() => navigate(`/test/${mod.id}`)}
    />
  );
  return (
    <VStack
      as="article"
      gap={3}
      className={`sk-check ${highlight ? 'is-new' : ''}`}
      {...({ id: `result-${mod.id}`, 'aria-labelledby': `rt-${mod.id}` } as object)}
    >
      <HStack gap={3} vAlign="start">
        <CheckGlyph id={mod.id} />
        <VStack gap={1.5} hAlign="start" className="sk-check__title">
          <Heading level={3} {...({ id: `rt-${mod.id}` } as object)}>
            {t(mod.title)}
          </Heading>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <StatusBadge status={r.status} />
            <Text type="supporting" color="secondary" hasTabularNumbers>
              <bdi>{formatDate(r.completedAt, lang)}</bdi>
            </Text>
          </HStack>
        </VStack>
      </HStack>
      <Figures rows={metrics} />
      <Text textWrap="pretty" display="block" {...({ dir: 'auto' } as object)}>
        {translate(lang, mod.ns, r.summary, r.summaryParams)}
      </Text>
      {again && <HStack>{redo}</HStack>}
      {View || advice.length > 0 ? (
        <Collapsible
          className="sk-check__more"
          defaultIsOpen={highlight}
          trigger={
            <HStack gap={2} vAlign="center">
              <ListChecks {...glyph} className="sk-check__moreicon" />
              <Text type="label">{t('common:results.advice')}</Text>
            </HStack>
          }
        >
          <VStack gap={4} paddingBlockStart={2}>
            {advice.length > 0 && (
              <ul className="sk-advice">
                {advice.map((a) => (
                  <li key={a}>
                    <Check size={16} strokeWidth={2.25} aria-hidden="true" />
                    <Text textWrap="pretty">{t(a)}</Text>
                  </li>
                ))}
              </ul>
            )}
            {View && (
              <div className="sk-check__view">
                <View result={r} />
              </div>
            )}
            {!again && <HStack>{redo}</HStack>}
          </VStack>
        </Collapsible>
      ) : (
        !again && <HStack>{redo}</HStack>
      )}
    </VStack>
  );
}

function TodoRow({ mod }: { mod: ScreeningModule }) {
  const t = useT();
  return (
    <ListItem
      label={<Text type="label">{t(`${mod.ns}:${mod.title}`)}</Text>}
      startContent={<CheckGlyph id={mod.id} />}
      endContent={<Button label={t('start')} variant="secondary" size="md" onClick={() => navigate(`/test/${mod.id}`)} />}
    />
  );
}
