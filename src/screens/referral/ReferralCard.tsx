import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { navigate } from '../../core/router';
import { useCurrent } from '../../core/store';
import { useT } from '../../i18n';
import { getModule } from '../../modules/registry';
import { Button, Screen } from '../../ui';
import { Icon, LogoMark } from '../parts';
import { formatDate, personParts, STATUS_GLYPH, useLang } from '../format';
import { toast } from '../toast';
import { worstStatus } from '../triage';
import { encodeReferral, referralUrl, screeningToReferral } from './codec';
import { ReferralRows } from './ReferralRows';

/**
 * Printable referral card with a QR code. The QR holds a link whose #fragment carries the results, so any phone
 * camera opens them in SehatKit's read-only viewer — no server, no account, no app install needed.
 */
export function ReferralCard() {
  const t = useT();
  const lang = useLang();
  const current = useCurrent();
  const data = useMemo(() => (current ? screeningToReferral(current) : null), [current]);
  const url = useMemo(() => (data && data.results.length ? referralUrl(encodeReferral(data)) : ''), [data]);
  const [qr, setQr] = useState('');
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    // Black on white regardless of theme: QR scanners need maximum contrast. ECC "M" while small, "L" when long.
    QRCode.toString(url, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: url.length > 380 ? 'L' : 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((svg) => alive && setQr(svg))
      .catch(() => alive && setQr(''));
    return () => {
      alive = false;
    };
  }, [url]);

  if (!current || !data || data.results.length === 0) {
    return (
      <Screen title={t('card.title')} back="/results">
        <div className="sk-empty">
          <span className="sk-empty__icon" aria-hidden="true">🪪</span>
          <p>{t('card.noResults')}</p>
        </div>
        <Button block onClick={() => navigate('/')}>
          {t('nav.home')}
        </Button>
      </Screen>
    );
  }

  const worst = worstStatus(data.results.map((r) => r.status))!;
  const who = data.name || t('card.someone');

  const share = async () => {
    const lines = data.results.map((r) => {
      const m = getModule(r.testId);
      return `${m?.icon ?? '•'} ${m ? t(`${m.ns}:${m.title}`) : r.testId}: ${STATUS_GLYPH[r.status]} ${t(`status.${r.status}`)}`;
    });
    const text = `${t('card.shareTitle', { name: who })}\n${t(`overall.${worst}.title`)}\n\n${lines.join('\n')}\n\n${t('disclaimer')}`;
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
      back="/results"
      footer={
        <div className="sk-btnrow">
          <Button icon={<Icon name="share" />} onClick={() => void share()}>
            {t('card.share')}
          </Button>
          <Button variant="secondary" icon={<Icon name="print" />} onClick={() => window.print()}>
            {t('card.print')}
          </Button>
        </div>
      }
    >
      <article className="sk-rcard sk-printable" aria-labelledby="rcard-title">
        <header className="sk-rcard__band">
          <LogoMark size={34} />
          <div className="sk-rcard__brandtext">
            <p className="sk-rcard__brand">SehatKit</p>
            <h2 id="rcard-title" className="sk-rcard__title">
              {t('card.heading')}
            </h2>
          </div>
          <time className="sk-rcard__date" dateTime={new Date(data.date).toISOString()}>
            {formatDate(data.date, lang, false)}
          </time>
        </header>

        <dl className="sk-rcard__facts">
          {facts.map((f) => (
            <div key={f.k}>
              <dt>{f.k}</dt>
              <dd>{f.v}</dd>
            </div>
          ))}
        </dl>

        <div className={`sk-rcard__overall sk-rcard__overall--${worst}`}>
          <span className="sk-rcard__glyph" aria-hidden="true">
            {STATUS_GLYPH[worst]}
          </span>
          <div>
            <p className="sk-rcard__overalltitle">{t(`overall.${worst}.title`)}</p>
            <p className="sk-rcard__overallnext">{t(`overall.${worst}.next`)}</p>
          </div>
        </div>

        <ReferralRows results={data.results} />

        <div className="sk-rcard__perf" aria-hidden="true" />

        <div className="sk-rcard__qrwrap">
          {qr ? (
            <div className="sk-rcard__qr" role="img" aria-label={t('card.qrAlt')} dangerouslySetInnerHTML={{ __html: qr }} />
          ) : (
            <div className="sk-rcard__qr sk-rcard__qr--loading" aria-hidden="true" />
          )}
          <div className="sk-rcard__qrtext">
            <p className="sk-rcard__scan">
              <span aria-hidden="true">📷 </span>
              {t('card.scan')}
            </p>
            <p className="sk-rcard__privacy">
              <Icon name="lock" size={16} className="sk-inline-icon" /> {t('card.privacy')}
            </p>
          </div>
        </div>

        <p className="sk-rcard__foot">{t('disclaimer')}</p>
      </article>

      {manual && (
        <div className="sk-field">
          <label htmlFor="card-link" className="sk-label">
            {t('card.copyFail')}
          </label>
          <textarea id="card-link" className="sk-input sk-input--mono" readOnly rows={4} value={url} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
    </Screen>
  );
}
