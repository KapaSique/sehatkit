import { navigate } from '../core/router';
import { useT } from '../i18n';
import { MODULES } from '../modules/registry';
import { Button, Screen } from '../ui';

/** Temporary screens — replaced by the real app shell implementation. */
export function Home() {
  const t = useT();
  return (
    <Screen title={t('appName')}>
      {MODULES.map((m) => (
        <Button key={m.id} variant="secondary" block onClick={() => navigate(`/test/${m.id}`)}>
          {m.icon} {m.id}
        </Button>
      ))}
    </Screen>
  );
}

export function Results() {
  return (
    <Screen title="Results" back="/">
      <pre>{localStorage.getItem('sehatkit.current.v1')}</pre>
    </Screen>
  );
}
