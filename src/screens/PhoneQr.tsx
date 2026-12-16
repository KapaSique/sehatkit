import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Eye } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { EXAMPLE, navigate } from '../core/router';
import { useT } from '../i18n';
import { STROKE } from '../ui/icons';

/** On a computer: the checks need a phone's screen, camera and speaker, so hand the address over as a QR code,
 *  next to the way to see a result without doing any check. */
export function PhoneQr() {
  const t = useT();
  const [qr, setQr] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(location.origin + location.pathname, { type: 'svg', margin: 4, color: { dark: '#000000', light: '#ffffff' } })
      .then((svg) => alive && setQr(svg))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return (
    <Card variant="muted" padding={4}>
      <HStack gap={4} vAlign="center">
        {qr && <div className="sk-phoneqr" role="img" aria-label={t('home.phoneAlt')} dangerouslySetInnerHTML={{ __html: qr }} />}
        <VStack gap={3} hAlign="start" className="sk-grow">
          <Text color="secondary" textWrap="pretty" display="block">
            {t('home.phone')}
          </Text>
          <Button label={t('sample.open')} variant="secondary" icon={<Eye size={18} strokeWidth={STROKE} aria-hidden="true" />} onClick={() => navigate(`/r/${EXAMPLE}`)} />
        </VStack>
      </HStack>
    </Card>
  );
}
