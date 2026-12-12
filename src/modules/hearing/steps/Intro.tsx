import { useT } from '../../../i18n';
import { Button, Card, Screen } from '../../../ui';
import { Say } from '../components/Say';

export function Intro({ onStart, onBack }: { onStart: () => void; onBack: () => void }) {
  const t = useT('hearing');
  return (
    <Screen
      title={t('intro.title')}
      onBack={onBack}
      footer={
        <Button block onClick={onStart}>
          {t('common:start')}
        </Button>
      }
    >
      <div className="hearing-hero" aria-hidden="true">
        👂
      </div>
      <Say text={t('intro.lead')} speech={`${t('intro.lead')} ${t('intro.why')}`} />
      <Card tone="brand">
        <p className="hearing-fact">
          <strong>{t('intro.stat')}</strong>
        </p>
        <p className="hearing-fact">{t('intro.why')}</p>
      </Card>
      <div>
        <h2 className="hearing-h2">{t('intro.need')}</h2>
        <ul className="hearing-chips">
          <li className="hearing-chip">
            <span aria-hidden="true">🎧</span> {t('common:need.headphones')}
          </li>
          <li className="hearing-chip">
            <span aria-hidden="true">🤫</span> {t('common:need.quiet')}
          </li>
          <li className="hearing-chip">
            <span aria-hidden="true">⏱️</span> {t('intro.time')}
          </li>
        </ul>
      </div>
      <p className="hearing-small">{t('common:disclaimer')}</p>
    </Screen>
  );
}
