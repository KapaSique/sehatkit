import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { LANGS, RTL_LANGS } from '../core/settings';
import type { Lang } from '../core/types';
import { useT } from '../i18n';
import { useToastText } from './toast';
import {
  Check,
  ChevronRight,
  CircleCheck,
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
import { textOf } from '../ui/text';
import './shell.css';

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

// ---------------------------------------------------------------- modal sheet (Astryx BottomSheet: native modal
// <dialog>, focus trap, Esc / scrim / swipe to close, focus goes to [data-autofocus] and returns to the opener)

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const id = useId();
  const t = useT();
  return (
    <BottomSheet
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      label={textOf(title)}
      height="hug"
      padding={4}
      {...({ className: 'sk-sheet2' } as object)}
    >
      <VStack gap={3}>
        <HStack gap={3} vAlign="center" hAlign="between" className="sk-sheet2__head">
          <Heading level={2} id={id} className="sk-sheet2__title">
            {title}
          </Heading>
          <IconButton
            label={t('close')}
            variant="secondary"
            size="lg"
            icon={<X size={20} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={onClose}
          />
        </HStack>
        {children}
      </VStack>
    </BottomSheet>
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
      <VStack gap={5}>
        <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block">
          {text}
        </Text>
        <VStack gap={3}>
          <AxButton
            label={confirmLabel}
            variant="destructive"
            size="lg"
            width="100%"
            icon={<Trash2 size={20} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={onConfirm}
          />
          <AxButton label={t('cancel')} variant="secondary" size="lg" width="100%" data-autofocus onClick={onClose} />
        </VStack>
      </VStack>
    </Sheet>
  );
}

// ---------------------------------------------------------------- language list

export function LanguageList({ value, onPick }: { value: Lang; onPick: (l: Lang) => void }) {
  return (
    <ul className="sk-langlist" role="list">
      {LANGS.map((l) => {
        const on = l.code === value;
        return (
          <li key={l.code}>
            <button
              type="button"
              className="sk-langopt"
              aria-pressed={on}
              data-autofocus={on ? true : undefined}
              onClick={() => onPick(l.code)}
            >
              <span className="sk-langopt__text">
                <Text
                  type="large"
                  className="sk-langopt__native"
                  {...({ lang: l.code, dir: RTL_LANGS.includes(l.code) ? 'rtl' : 'ltr' } as object)}
                >
                  {l.native}
                </Text>
                {l.native !== l.english && (
                  <Text type="supporting" className="sk-langopt__en" {...({ lang: 'en' } as object)}>
                    {l.english}
                  </Text>
                )}
              </span>
              <span className="sk-langopt__mark" aria-hidden="true">
                {on && <Check size={16} strokeWidth={2.5} />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- form controls

/** Accessible on/off switch row (Astryx Switch: a native checkbox with role="switch"; the hint describes it). */
export function Toggle({
  label,
  hint,
  checked,
  onChange,
  icon,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Optional leading glyph, so the row lines up with the other settings rows. */
  icon?: ReactNode;
}) {
  return (
    <div className="sk-toggle">
      {icon != null && (
        <span className="sk-shico" aria-hidden="true">
          {icon}
        </span>
      )}
      <Switch
        className="sk-toggle__switch"
        label={label}
        description={hint}
        value={checked}
        onChange={(v) => onChange(v)}
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
        // a native switch toggles on Space; keep Enter working too, as the old button did
        onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
          if (e.key === 'Enter' && (e.target as HTMLElement).matches('input')) {
            e.preventDefault();
            onChange(!checked);
          }
        }}
      />
    </div>
  );
}

/** Row of mutually exclusive buttons (aria-pressed). Pressing the chosen one again still calls onChange. */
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
      {text && (
        <Text type="label" className="sk-toast">
          <CircleCheck size={18} strokeWidth={STROKE} aria-hidden="true" />
          {text}
        </Text>
      )}
    </div>
  );
}
