import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { VStack } from '@astryxdesign/core/VStack';
import { Camera, Home as HomeIcon, ListChecks, Lock, Printer, QrCode, Share2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { EXAMPLE, navigate } from '../../core/router';
import { useCurrent } from '../../core/store';
import { useT } from '../../i18n';
import { getModule, MODULES } from '../../modules/registry';
import { Screen } from '../../ui';
import { STATUS_ICON, STROKE } from '../../ui/icons';
import { LogoMark } from '../LogoMark';
import { formatDate, personParts, STATUS_GLYPH, useLang } from '../format';
import { toast } from '../toast';
import { overallVerdict } from '../triage';
import { encodeReferral, referralUrl, screeningToReferral } from './codec';
import { ExampleNote } from './ExampleNote';
import { ReferralRows } from './ReferralRows';
import { SAMPLE } from './sample';
import '../results.css';

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

/**
 * Printable referral card with a QR code. The QR holds a link whose #fragment carries the results, so any phone
 * camera opens them in SehatKit's read-only viewer — no server, no account, no app install needed.
 * `example` shows the card of the sample person instead of the current screening.
 */
export function ReferralCard({ example = false }: { example?: boolean }) {
  const t = useT();
  const lang = useLang();
  const current = useCurrent();
  const data = useMemo(() => (example ? SAMPLE : current ? screeningToReferral(current) : null), [example, current]);
  const url = useMemo(() => (data && data.results.length ? referralUrl(encodeReferral(data)) : ''), [data]);
  const [qr, setQr] = useState('');
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    // Black on white regardless of theme, with the standard 4-module quiet zone: QR scanners need maximum contrast.
    // ECC "M" while small, "L" when long.
    QRCode.toString(url, {
      type: 'svg',
      margin: 4,
      errorCorrectionLevel: url.length > 380 ? 'L' : 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((svg) => alive && setQr(svg))
      .catch(() => alive && setQr(''));
    return () => {
      alive = false;
    };
  }, [url]);

  if (!data || data.results.length === 0) {
    return (
      <Screen title={t('card.title')} back="/results">
        <VStack gap={2} hAlign="center" className="sk-void">
          <span className="sk-glyph" aria-hidden="true">
            <QrCode size={26} strokeWidth={STROKE} />
          </span>
          <Text type="large" textWrap="pretty" justify="center">
            {t('card.noResults')}
          </Text>
        </VStack>
        <Button label={t('nav.home')} variant="primary" size="lg" width="100%" icon={<HomeIcon {...glyph} />} onClick={() => navigate('/')} />
      </Screen>
    );
  }

  const verdict = overallVerdict(data.results, MODULES.length)!;
  const who = data.name || t('card.someone');
  const VerdictIcon = verdict.partial ? ListChecks : STATUS_ICON[verdict.status];

  const share = async () => {
    const lines = data.results.map((r) => {
      const m = getModule(r.testId);
      return `${m?.icon ?? '•'} ${m ? t(`${m.ns}:${m.title}`) : r.testId}: ${STATUS_GLYPH[r.status]} ${t(`status.${r.status}`)}`;
    });
    const text = `${example ? `${t('sample.note')}\n` : ''}${t('card.shareTitle', { name: who })}\n${t(verdict.title)}\n\n${lines.join('\n')}\n\n${t('disclaimer')}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: t('card.heading'), text, url });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast(t('card.copied'));
    } catch {
      setManual(true);
    }
  };

  const facts = [
    { k: t('card.person'), v: data.name || '—' },
    { k: t('profile.age'), v: personParts({ age: data.age }, t)[0] ?? '—' },
    { k: t('profile.sex'), v: data.sex ? t(`sex.${data.sex}`) : '—' },
    { k: t('card.place'), v: data.place || '—' },
  ];

  return (
    <Screen
      title={t('card.title')}
      back={example ? `/r/${EXAMPLE}` : '/results'}
      footer={
        <div className="sk-actions">
          <Button label={t('card.share')} variant="primary" size="lg" width="100%" icon={<Share2 {...glyph} />} onClick={() => void share()} />
          <Button label={t('card.print')} variant="secondary" size="lg" width="100%" icon={<Printer {...glyph} />} onClick={() => window.print()} />
        </div>
      }
    >
      <article className="sk-ticket sk-printable" aria-labelledby="rcard-title">
        <VStack gap={1} className={`sk-ticket__strip sk-tone--${verdict.status}`}>
          <HStack gap={2} vAlign="start">
            <VerdictIcon size={22} strokeWidth={2.25} aria-hidden="true" className="sk-ticket__stripicon" />
            <Text type="large" weight="semibold" textWrap="balance">
              {t(verdict.title)}
            </Text>
          </HStack>
          {verdict.lines.map((l) => (
            <Text key={l.key} type="supporting" textWrap="pretty" display="block">
              {t(l.key, l.params)}
            </Text>
          ))}
        </VStack>

        {example && <ExampleNote />}

        <VStack as="header" gap={2}>
          <HStack hAlign="between" vAlign="center" gap={3}>
            <HStack gap={2} vAlign="center">
              <LogoMark size={28} />
              <Text type="label" className="sk-ticket__brand">
                SehatKit
              </Text>
            </HStack>
            <time dateTime={new Date(data.date).toISOString()}>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {/* isolated, direction from its own text: the month name is localised, so a forced ltr would scramble ur/ar */}
                <bdi>{formatDate(data.date, lang, false)}</bdi>
              </Text>
            </time>
          </HStack>
          <Heading level={2} textWrap="balance" className="sk-ticket__title" {...({ id: 'rcard-title' } as object)}>
            {t('card.heading')}
          </Heading>
        </VStack>

        <dl className="sk-facts">
          {facts.map((f) => (
            <div key={f.k}>
              <dt>
                <Text type="supporting" color="secondary">
                  {f.k}
                </Text>
              </dt>
              <dd dir="auto">
                <Text type="label" weight="semibold">
                  {f.v}
                </Text>
              </dd>
            </div>
          ))}
        </dl>

        <ReferralRows results={data.results} />

        <div className="sk-ticket__perf" aria-hidden="true" />

        <div className="sk-ticket__scan">
          {qr ? (
            <div className="sk-qr" role="img" aria-label={t('card.qrAlt')} dangerouslySetInnerHTML={{ __html: qr }} />
          ) : (
            <div className="sk-qr sk-qr--loading" aria-hidden="true" />
          )}
          <VStack gap={2}>
            <HStack gap={2} vAlign="start" className="sk-ticket__scanline">
              <Camera size={20} strokeWidth={STROKE} aria-hidden="true" className="sk-ticket__scanicon" />
              <Text type="label" weight="semibold" textWrap="pretty">
                {t('card.scan')}
              </Text>
            </HStack>
            <HStack gap={2} vAlign="start" className="sk-meta">
              <Lock size={16} strokeWidth={STROKE} aria-hidden="true" />
              <Text type="supporting" color="secondary" textWrap="pretty">
                {t('card.privacy')}
              </Text>
            </HStack>
          </VStack>
        </div>

        <Text type="supporting" color="secondary" textWrap="pretty" display="block" className="sk-ticket__foot">
          {t('disclaimer')}
        </Text>
      </article>

      {manual && (
        <TextArea
          {...({ id: 'card-link' } as object)}
          label={t('card.copyFail')}
          value={url}
          isReadOnly
          rows={4}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </Screen>
  );
}
