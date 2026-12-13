import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { Compass, House } from 'lucide-react';
import { navigate } from '../core/router';
import { useT } from '../i18n';
import { Screen } from '../ui';
import { STROKE } from '../ui/icons';
import './shell.css';

export function NotFound() {
  const t = useT();
  return (
    <Screen title={t('notFound.title')} back="/">
      <div className="sk-lost">
        <span className="sk-lost__mark" aria-hidden="true">
          <Compass size={40} strokeWidth={STROKE} />
        </span>
        <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block" className="sk-lost__text" as="p">
          {t('notFound.text')}
        </Text>
        <div className="sk-lost__actions">
          <Button
            label={t('nav.home')}
            variant="primary"
            size="lg"
            width="100%"
            icon={<House size={18} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={() => navigate('/')}
          />
        </div>
      </div>
    </Screen>
  );
}
