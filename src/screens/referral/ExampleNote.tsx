import { Text } from '@astryxdesign/core/Text';
import { FlaskConical } from 'lucide-react';
import { useT } from '../../i18n';
import { Callout } from '../../ui';
import { STROKE } from '../../ui/icons';

/** Says that the data on this screen (and on its printed card) belongs to nobody. */
export function ExampleNote() {
  const t = useT();
  return (
    <Callout tone="monitor" icon={<FlaskConical size={20} strokeWidth={STROKE} />}>
      <Text type="label" weight="semibold">
        {t('sample.note')}
      </Text>
    </Callout>
  );
}
