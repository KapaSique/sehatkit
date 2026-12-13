import { useEffect, useId, useRef, type ReactNode } from 'react';
import { LANGS } from '../core/settings';
import type { Lang } from '../core/types';
import { useT } from '../i18n';
import { useToastText } from './toast';
import {
  Check,
  ChevronRight,
  CloudCheck,
  Download,
  Globe,
  Info,
  Lock,
  Minus,
  MonitorDown,
  Pencil,
  Plus,
  Printer,
  Ruler,
  Search,
  Settings,
  Share2,
  Trash2,
  User,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { STROKE } from '../ui/icons';

/** Building blocks used only by the app shell screens (shared primitives stay in src/ui). */

// ---------------------------------------------------------------- icons (Lucide line icons, inherit currentColor)

const ICONS = {
  globe: Globe,
  gear: Settings,
  offline: CloudCheck,
  share: Share2,
  print: Printer,
  user: User,
  users: Users,
  chevron: ChevronRight,
  download: Download,
  trash: Trash2,
  search: Search,
  plus: Plus,
  minus: Minus,
  info: Info,
  lock: Lock,
  install: MonitorDown,
  speaker: Volume2,
  ruler: Ruler,
  check: Check,
  close: X,
  pen: Pencil,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, className = '' }: { name: IconName; size?: number; className?: string }) {
  const Glyph = ICONS[name];
  return (
    <Glyph
      size={size}
      strokeWidth={STROKE}
      aria-hidden="true"
      focusable="false"
      className={`sk-icon ${name === 'chevron' ? 'sk-flip' : ''} ${className}`}
    />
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
