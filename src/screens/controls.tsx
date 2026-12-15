import type { KeyboardEvent, ReactNode } from 'react';
import { Switch } from '@astryxdesign/core/Switch';
import './shell.css';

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
