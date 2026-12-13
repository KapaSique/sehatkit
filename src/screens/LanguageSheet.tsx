import { useSettings } from '../core/settings';
import { useT } from '../i18n';
import { LanguageList, Sheet } from './parts';

/** The header's language picker. Loaded on first tap, so the bottom-sheet code stays out of the first paint. */
export function LanguageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { settings, update } = useSettings();
  return (
    <Sheet open={open} onClose={onClose} title={t('lang.title')}>
      <LanguageList
        value={settings.lang}
        onPick={(lang) => {
          update({ lang });
          onClose();
        }}
      />
    </Sheet>
  );
}
