import { navigate } from '../core/router';
import { useT } from '../i18n';
import { Button, Screen } from '../ui';

export function NotFound() {
  const t = useT();
  return (
    <Screen title={t('notFound.title')} back="/">
      <div className="sk-empty">
        <span className="sk-empty__icon" aria-hidden="true">🧭</span>
        <p>{t('notFound.text')}</p>
      </div>
      <Button block onClick={() => navigate('/')}>
        {t('nav.home')}
      </Button>
    </Screen>
  );
}
