import { useMemo, useState } from 'react';
import { navigate } from '../../core/router';
import { useSettings } from '../../core/settings';
import { newPerson, saveResult, startScreening } from '../../core/store';
import { useT } from '../../i18n';
import { getModule } from '../../modules/registry';
import { Button, Callout, Screen } from '../../ui';
import { OverallBanner } from '../Results';
import { Icon } from '../parts';
import { formatDate, personParts, useLang } from '../format';
import { worstStatus } from '../triage';
import { decodeReferral } from './codec';
import { ReferralRows } from './ReferralRows';

/**
 * Read-only view of a scanned referral (#/r/<payload>). Works on a phone that has never used SehatKit:
 * no onboarding, nothing stored unless a health worker chooses "Add to my register".
 */
export function ReferralViewer({ payload }: { payload?: string }) {
  const t = useT();
  const lang = useLang();
  const { settings } = useSettings();
  const data = useMemo(() => decodeReferral(payload), [payload]);
  const [saved, setSaved] = useState(false);

  if (!data) {
    return (
      <Screen title={t('viewer.title')}>
        <div className="sk-empty">
          <span className="sk-empty__icon" aria-hidden="true">🧩</span>
          <p className="sk-empty__title">{t('viewer.invalid')}</p>
          <p className="sk-muted">{t('viewer.invalidHint')}</p>
        </div>
        <Button block onClick={() => navigate('/')}>
          {t('viewer.open')}
        </Button>
      </Screen>
    );
  }

  const worst = worstStatus(data.results.map((r) => r.status));
  const parts = personParts(data, t);
  const attention = data.results
    .filter((r) => r.status !== 'pass')
    .map((r) => {
      const m = getModule(r.testId);
      return { icon: m?.icon ?? '•', title: m ? t(`${m.ns}:${m.title}`) : r.testId, status: r.status };
    });

  /** Community health worker: copy this referral into the local register to follow the person up. */
  const addToRegister = () => {
    startScreening(newPerson({ name: data.name, age: data.age, sex: data.sex, place: data.place }));
    for (const r of data.results) {
      saveResult({
        testId: r.testId,
        status: r.status,
        completedAt: data.date,
        summary: r.summary ?? `common:status.${r.status}`,
        summaryParams: r.summaryParams,
        metrics: r.metrics,
      });
    }
    setSaved(true);
    navigate('/results');
  };

  return (
    <Screen title={t('viewer.title')}>
      <div className="sk-viewer__meta">
        <p className="sk-personline">
          <Icon name="user" size={18} /> {parts.length ? parts.join(' · ') : t('card.someone')}
        </p>
        <p className="sk-muted">{t('viewer.from', { date: formatDate(data.date, lang) })}</p>
      </div>

      {worst ? (
        <OverallBanner status={worst} attention={attention} />
      ) : (
        <Callout>{t('viewer.empty')}</Callout>
      )}

      {data.results.length > 0 && (
        <section aria-labelledby="viewer-res" className="sk-stack">
          <h2 id="viewer-res" className="sk-h2">
            {t('results.each')}
          </h2>
          <div className="sk-card sk-card--flush">
            <ReferralRows results={data.results} />
          </div>
        </section>
      )}

      <Callout icon="ⓘ">{t('viewer.note')}</Callout>

      <div className="sk-stack">
        {settings.chw && settings.onboarded && (
          <Button block disabled={saved} icon={<Icon name="users" />} onClick={addToRegister}>
            {t('viewer.save')}
          </Button>
        )}
        <Button variant="secondary" block onClick={() => navigate('/')}>
          {t('viewer.open')}
        </Button>
      </div>
    </Screen>
  );
}
