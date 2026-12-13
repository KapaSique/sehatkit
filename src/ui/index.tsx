import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Token } from '@astryxdesign/core/Token';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { useSpeaking } from '../core/voice';
import type { Status } from '../core/types';
import { useT } from '../i18n';
import { STATUS_COLOR, STATUS_ICON, STROKE } from './icons';
import { textOf } from './text';

/**
 * Shared UI primitives, built on Astryx (src/themes/sehat is the theme). Every test module uses these, so a change
 * here restyles the whole app. Rule for contributors: you may ADD props/components here, never change existing prop
 * meanings.
 */

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'lg';
  block?: boolean;
  icon?: ReactNode;
  type?: 'button' | 'submit' | 'reset';
};

const VARIANT = { primary: 'primary', secondary: 'secondary', ghost: 'ghost', danger: 'destructive' } as const;

export function Button({
  variant = 'primary',
  size = 'lg',
  block,
  icon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: BtnProps) {
  const label = rest['aria-label'] ?? textOf(children);
  return (
    <AxButton
      {...(rest as object)}
      label={label}
      variant={VARIANT[variant]}
      size={size}
      type={type}
      isDisabled={disabled}
      icon={icon}
      width={block ? '100%' : undefined}
      className={`sk-btn ${block ? 'sk-btn--block' : ''} ${className}`}
    >
      {typeof children === 'string' ? undefined : children}
    </AxButton>
  );
}

const CARD_VARIANT = {
  pass: 'green',
  monitor: 'orange',
  refer: 'orange',
  urgent: 'red',
  inconclusive: 'gray',
  brand: 'muted',
} as const;

export function Card({ children, className = '', tone }: { children: ReactNode; className?: string; tone?: Status | 'brand' }) {
  return (
    <AxCard {...({ className: `sk-card ${tone ? `sk-card--${tone}` : ''} ${className}` } as object)} variant={tone ? CARD_VARIANT[tone] : 'default'}>
      {children}
    </AxCard>
  );
}

/** Full page layout: title row with back button, scrollable content, optional sticky footer actions. */
export function Screen({
  title,
  back,
  onBack,
  children,
  footer,
}: {
  title?: ReactNode;
  back?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const t = useT();
  return (
    <section className="sk-screen">
      {(title || back || onBack) && (
        <header className="sk-screen__head">
          {(back || onBack) && (
            <IconButton
              label={t('back')}
              variant="secondary"
              size="lg"
              icon={<ArrowLeft className="sk-flip" size={20} strokeWidth={STROKE} aria-hidden="true" />}
              onClick={() => (onBack ? onBack() : navigate(back!))}
            />
          )}
          {title && (
            <Heading level={1} className="sk-screen__title" textWrap="balance">
              {title}
            </Heading>
          )}
        </header>
      )}
      <div className="sk-screen__body">{children}</div>
      {footer && <div className="sk-screen__footer">{footer}</div>}
    </section>
  );
}

/** Progress through a multi-step test. */
export function Progress({ value, max, label }: { value: number; max: number; label?: string }) {
  const v = Math.max(0, Math.min(max, value));
  return <ProgressBar className="sk-progress" label={label ?? `${v} / ${max}`} isLabelHidden value={v} max={Math.max(1, max)} {...({} as object)} />;
}

/** Large tappable answer grid (e.g. 4 directions, yes/no, numbers). */
export function ChoiceGrid({
  options,
  onChoose,
  columns = 2,
  disabled,
}: {
  options: { value: string; label: ReactNode; ariaLabel?: string }[];
  onChoose: (value: string) => void;
  columns?: number;
  disabled?: boolean;
}) {
  return (
    <div className="sk-choices" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="sk-choice"
          aria-label={o.ariaLabel}
          disabled={disabled}
          onClick={(e) => {
            // Pointer taps: drop focus so the highlight doesn't carry over to the same slot on the next question
            // (it could hint an answer). Keyboard activation (detail === 0) keeps focus for keyboard users.
            if (e.detail > 0) e.currentTarget.blur();
            onChoose(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const CALLOUT_VARIANT = {
  brand: 'muted',
  pass: 'green',
  monitor: 'orange',
  refer: 'orange',
  urgent: 'red',
  inconclusive: 'gray',
} as const;

export function Callout({ children, tone = 'brand', icon }: { children: ReactNode; tone?: Status | 'brand'; icon?: ReactNode }) {
  return (
    <AxCard {...({ className: `sk-callout sk-callout--${tone}`, role: 'note' } as object)} variant={CALLOUT_VARIANT[tone]} padding={3}>
      <HStack gap={3} vAlign="start">
        {icon != null && (
          <span className="sk-callout__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <VStack gap={1} className="sk-callout__body">
          {children}
        </VStack>
      </HStack>
    </AxCard>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const t = useT();
  const Glyph = STATUS_ICON[status];
  return (
    <Token
      {...({ className: `sk-badge sk-badge--${status}` } as object)}
      size="sm"
      color={STATUS_COLOR[status]}
      label={t(`status.${status}`)}
      icon={<Glyph size={14} strokeWidth={2} aria-hidden="true" />}
    />
  );
}

/** Numbered instruction list; a step may carry its own glyph (a Lucide icon) instead of its number. */
export function Steps({ items }: { items: { icon?: ReactNode; text: ReactNode }[] }) {
  return (
    <ol className="sk-steps">
      {items.map((it, i) => (
        <li key={i} className="sk-steps__item">
          <span className="sk-steps__num" aria-hidden="true">
            {it.icon ?? i + 1}
          </span>
          <span className="sk-steps__text">{it.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** Button that reads text aloud (speaker icon). */
/**
 * Read-aloud control. With `hasOrb`, a small orb beside it says "SehatKit is speaking" while speech plays — the
 * orb's only meaning. Opt-in, and only on instruction screens: never during a stimulus or a measuring window
 * (it could leak a tone, pace a child's breathing or pass for a pulse).
 */
export function SpeakButton({ onSpeak, label, hasOrb = false }: { onSpeak: () => void; label: string; hasOrb?: boolean }) {
  const speaking = useSpeaking();
  const { settings } = useSettings();
  return (
    <HStack gap={2} vAlign="center" className="sk-speak">
      <IconButton
        label={label}
        tooltip={label}
        variant="secondary"
        size="lg"
        icon={<Volume2 size={20} strokeWidth={STROKE} aria-hidden="true" />}
        onClick={onSpeak}
      />
      {hasOrb && settings.contrast !== 'high' && (
        <span className={`sk-orb sk-orb--css sk-orb--mini ${speaking ? 'is-speaking' : ''}`} aria-hidden="true" />
      )}
    </HStack>
  );
}
