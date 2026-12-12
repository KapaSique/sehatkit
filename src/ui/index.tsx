import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { navigate } from '../core/router';
import type { Status } from '../core/types';
import { useT } from '../i18n';

/**
 * Shared UI primitives. Styling lives in src/index.css (classes prefixed `sk-`).
 * Rule for contributors: you may ADD props/components here, never change existing prop meanings.
 */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'lg';
  block?: boolean;
  icon?: ReactNode;
};

export function Button({ variant = 'primary', size = 'lg', block, icon, className = '', children, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      className={`sk-btn sk-btn--${variant} sk-btn--${size} ${block ? 'sk-btn--block' : ''} ${className}`}
      {...rest}
    >
      {icon && <span className="sk-btn__icon" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}

export function Card({ children, className = '', tone }: { children: ReactNode; className?: string; tone?: Status | 'brand' }) {
  return <div className={`sk-card ${tone ? `sk-card--${tone}` : ''} ${className}`}>{children}</div>;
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
        <div className="sk-screen__head">
          {(back || onBack) && (
            <button
              type="button"
              className="sk-iconbtn"
              aria-label={t('back')}
              onClick={() => (onBack ? onBack() : navigate(back!))}
            >
              <span className="sk-flip" aria-hidden="true">←</span>
            </button>
          )}
          {title && <h1 className="sk-screen__title">{title}</h1>}
        </div>
      )}
      <div className="sk-screen__body">{children}</div>
      {footer && <div className="sk-screen__footer">{footer}</div>}
    </section>
  );
}

/** Progress through a multi-step test. */
export function Progress({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="sk-progress" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <div className="sk-progress__bar" style={{ width: `${pct}%` }} />
    </div>
  );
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

export function Callout({ children, tone = 'brand', icon }: { children: ReactNode; tone?: Status | 'brand'; icon?: ReactNode }) {
  return (
    <div className={`sk-callout sk-callout--${tone}`} role="note">
      {icon && <span className="sk-callout__icon" aria-hidden="true">{icon}</span>}
      <div>{children}</div>
    </div>
  );
}

const STATUS_ICON: Record<Status, string> = { pass: '✓', monitor: '•', refer: '!', urgent: '‼', inconclusive: '?' };

export function StatusBadge({ status }: { status: Status }) {
  const t = useT();
  return (
    <span className={`sk-badge sk-badge--${status}`}>
      <span aria-hidden="true">{STATUS_ICON[status]}</span> {t(`status.${status}`)}
    </span>
  );
}

/** Numbered instruction list with optional illustration emoji per step. */
export function Steps({ items }: { items: { icon?: string; text: ReactNode }[] }) {
  return (
    <ol className="sk-steps">
      {items.map((it, i) => (
        <li key={i} className="sk-steps__item">
          <span className="sk-steps__num" aria-hidden="true">{it.icon ?? i + 1}</span>
          <span>{it.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** Button that reads text aloud (speaker icon). */
export function SpeakButton({ onSpeak, label }: { onSpeak: () => void; label: string }) {
  return (
    <button type="button" className="sk-iconbtn" aria-label={label} title={label} onClick={onSpeak}>
      <span aria-hidden="true">🔊</span>
    </button>
  );
}
