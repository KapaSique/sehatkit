import type { ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight, Info, type LucideIcon } from 'lucide-react';
import type { Status } from '../../../core/types';
import { useT } from '../../../i18n';
import { Card, StatusBadge } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { Say } from './Say';

/** Ordered instruction list; each step carries one line glyph (the low-literacy cue) instead of an emoji. */
export function IconSteps({ items }: { items: { icon: LucideIcon; text: ReactNode }[] }) {
  return (
    <ol className="vision-steps">
      {items.map((it, i) => {
        const Glyph = it.icon;
        return (
          <li key={i} className="vision-steps__item">
            <span className="vision-steps__icon" aria-hidden="true">
              <Glyph size={22} strokeWidth={STROKE} />
            </span>
            <Text display="block" textWrap="pretty" className="vision-steps__text">
              {it.text}
            </Text>
          </li>
        );
      })}
    </ol>
  );
}

/** Quiet supporting line with a leading icon (tips, hints, the disclaimer). */
export function Note({ icon: Glyph, children, className = '' }: { icon: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <HStack gap={2} vAlign="start" className={`vision-note ${className}`}>
      <Glyph className="vision-note__icon" size={18} strokeWidth={STROKE} aria-hidden="true" />
      <Text type="supporting" color="secondary" display="block" textWrap="pretty">
        {children}
      </Text>
    </HStack>
  );
}

/** Lead card of a result: the status stamp (shown once), the one-line finding, and read-aloud. */
export function Verdict({ status, summary, speak }: { status: Status; summary: string; speak: string }) {
  return (
    <Card className={`vision-verdict vision-verdict--${status}`}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" gap={3}>
          <StatusBadge status={status} />
          <Say text={speak} />
        </HStack>
        <Heading level={2} textWrap="pretty" className="vision-result__summary">
          {summary}
        </Heading>
      </VStack>
    </Card>
  );
}

/** "What you can do": one row per advice line. */
export function AdviceList({ items }: { items: string[] }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <section className="vision-advice" aria-labelledby="vision-advice-title">
      <VStack gap={2}>
        <Heading level={2} className="vision-section" id="vision-advice-title">
          {t('results.advice')}
        </Heading>
        <ul className="vision-advice__list">
          {items.map((a) => (
            <li key={a} className="vision-advice__item">
              <ArrowRight className="vision-advice__icon sk-flip" size={18} strokeWidth={2} aria-hidden="true" />
              <Text display="block" textWrap="pretty">
                {a}
              </Text>
            </li>
          ))}
        </ul>
      </VStack>
    </section>
  );
}

export function Disclaimer() {
  const t = useT();
  return <Note icon={Info}>{t('disclaimer')}</Note>;
}
