import './shell.css';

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
