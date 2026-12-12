import { useT } from '../../../i18n';
import { Button, Screen } from '../../../ui';
import { Say } from '../components/Say';
import type { HearingMode } from '../logic/triage';

export function ModeSelect({
  mode,
  include8k,
  onChange,
  onNext,
  onBack,
}: {
  mode: HearingMode;
  include8k: boolean;
  onChange: (mode: HearingMode, include8k: boolean) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const t = useT('hearing');
  const options: { id: HearingMode; icon: string }[] = [
    { id: 'quick', icon: '⚡' },
    { id: 'full', icon: '📈' },
  ];
  return (
    <Screen
      title={t('mode.title')}
      onBack={onBack}
      footer={
        <Button block onClick={onNext}>
          {t('common:next')}
        </Button>
      }
    >
      <Say text={t('mode.lead')} />
      <div className="hearing-modes" role="radiogroup" aria-label={t('mode.title')}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={mode === o.id}
            className={`hearing-mode ${mode === o.id ? 'is-selected' : ''}`}
            onClick={() => onChange(o.id, include8k)}
          >
            <span className="hearing-mode__icon" aria-hidden="true">
              {o.icon}
            </span>
            <span className="hearing-mode__text">
              <strong>{t(`mode.${o.id}`)}</strong>
              <span>{t(`mode.${o.id}Desc`)}</span>
            </span>
            <span className="hearing-mode__check" aria-hidden="true">
              {mode === o.id ? '●' : '○'}
            </span>
          </button>
        ))}
      </div>
      {mode === 'full' && (
        <label className="hearing-check">
          <input type="checkbox" checked={include8k} onChange={(e) => onChange(mode, e.target.checked)} />
          <span>{t('mode.high')}</span>
        </label>
      )}
    </Screen>
  );
}
