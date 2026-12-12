import { useEffect, useId, useRef, type ReactNode } from 'react';
import { LANGS } from '../core/settings';
import type { Lang } from '../core/types';
import { useT } from '../i18n';
import { useToastText } from './toast';

/** Building blocks used only by the app shell screens (shared primitives stay in src/ui). */

// ---------------------------------------------------------------- icons (inline SVG, inherit currentColor)

const ICONS = {
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-8.5 9h17M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z',
  gear: 'M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Zm7.4 4.3.1-1.5-.1-1.5 2-1.6-2-3.4-2.4.9a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.4A7.5 7.5 0 0 0 7 6.4l-2.4-.9-2 3.4 2 1.6-.1 1.5.1 1.5-2 1.6 2 3.4 2.4-.9a7.5 7.5 0 0 0 2.6 1.5l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2.6-1.5l2.4.9 2-3.4-2-1.6Z',
  offline: 'M7 18h10.5a4.5 4.5 0 0 0 .6-9 6 6 0 0 0-11.5 1.6A3.8 3.8 0 0 0 7 18Zm2.2-4.4 2 2 3.8-3.9',
  share: 'M12 3v12m0-12L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
  print: 'M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8.5c.8-3.6 3.8-6 7.5-6s6.7 2.4 7.5 6',
  users:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6.5 9c.7-3.2 3.3-5.3 6.5-5.3s5.8 2.1 6.5 5.3M16 4.3a3.5 3.5 0 0 1 0 6.4m2.2 4.2c1.6.8 2.8 2.4 3.3 4.4',
  chevron: 'm9 5 7 7-7 7',
  download: 'M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9.5v.5',
  lock: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 15v2',
  install: 'M12 3v10m0 0-4-4m4 4 4-4M7 21h10a2 2 0 0 0 2-2v-3M5 16v3a2 2 0 0 0 2 2',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  ruler: 'm3 17 14-14 4 4L7 21zM7 13l2 2m1-5 2 2m1-5 2 2',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  pen: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`sk-icon ${name === 'chevron' ? 'sk-flip' : ''} ${className}`}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** SehatKit mark: a first-aid cross on a rounded tile, with an amber "pulse" dot. Colours follow the theme. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" className="sk-logo">
      <rect x="1" y="1" width="46" height="46" rx="14" className="sk-logo__bg" />
      <path d="M19.5 11.5h9v8h8v9h-8v8h-9v-8h-8v-9h8z" className="sk-logo__cross" />
      <circle cx="36.5" cy="11.5" r="4.25" className="sk-logo__dot" />
    </svg>
  );
}

// ---------------------------------------------------------------- modal sheet (native <dialog>: focus trap + Esc)

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const t = useT();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sk-sheet"
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="sk-sheet__inner">
          <div className="sk-sheet__head">
            <h2 id={id} className="sk-sheet__title">
              {title}
            </h2>
            <button type="button" className="sk-iconbtn" aria-label={t('close')} onClick={onClose}>
              <Icon name="close" size={20} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmSheet({
  open,
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="sk-muted">{text}</p>
      <div className="sk-stack">
        <button type="button" className="sk-btn sk-btn--danger sk-btn--lg sk-btn--block" onClick={onConfirm}>
          <Icon name="trash" />
          <span>{confirmLabel}</span>
        </button>
        <button type="button" className="sk-btn sk-btn--secondary sk-btn--lg sk-btn--block" data-autofocus onClick={onClose}>
          <span>{t('cancel')}</span>
        </button>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- language list

export function LanguageList({ value, onPick }: { value: Lang; onPick: (l: Lang) => void }) {
  return (
    <ul className="sk-langs" role="list">
      {LANGS.map((l) => (
        <li key={l.code}>
          <button
            type="button"
            className="sk-lang"
            aria-pressed={l.code === value}
            data-autofocus={l.code === value ? true : undefined}
            onClick={() => onPick(l.code)}
          >
            <span className="sk-lang__native" lang={l.code} dir={l.code === 'ur' || l.code === 'ar' ? 'rtl' : 'ltr'}>
              {l.native}
            </span>
            <span className="sk-lang__en" lang="en">
              {l.english}
            </span>
            <span className="sk-lang__tick" aria-hidden="true">
              {l.code === value && <Icon name="check" size={22} />}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- form controls

/** Accessible on/off switch row. */
export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="sk-row">
      <div className="sk-row__text">
        <span id={`${id}-l`} className="sk-row__label">
          {label}
        </span>
        {hint && (
          <span id={`${id}-h`} className="sk-row__hint">
            {hint}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={hint ? `${id}-h` : undefined}
        className="sk-switch"
        onClick={() => onChange(!checked)}
      >
        <span className="sk-switch__knob" aria-hidden="true">
          {checked ? '✓' : ''}
        </span>
      </button>
    </div>
  );
}

/** Row of mutually exclusive buttons (aria-pressed). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="sk-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="sk-seg__btn" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- toast (polite live region)

export function Toaster() {
  const text = useToastText();
  return (
    <div className="sk-toast-wrap" role="status" aria-live="polite">
      {text && <div className="sk-toast">{text}</div>}
    </div>
  );
}
