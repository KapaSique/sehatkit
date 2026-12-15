import { useSettings } from '../core/settings';
import { useT } from '../i18n';
import { LanguageList } from './LanguageList';
import { Sheet } from './sheets';
import { useChangeLang } from './useChangeLang';

/** The header's language picker. Loaded on first tap, so the bottom-sheet code stays out of the first paint. */
export function LanguageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { settings } = useSettings();
  const changeLang = useChangeLang();
  return (
    <Sheet open={open} onClose={onClose} title={t('lang.title')}>
      <LanguageList
        value={settings.lang}
        onPick={(lang) => {
          void changeLang(lang);
          onClose();
        }}
      />
    </Sheet>
  );
}
