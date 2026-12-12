import { useState } from 'react';
import { getCalibration } from '../core/calibration';
import { navigate } from '../core/router';
import { LANGS, useSettings } from '../core/settings';
import { clearAll } from '../core/store';
import type { Lang } from '../core/types';
import { speak } from '../core/voice';
import { useT } from '../i18n';
import { Button, Screen } from '../ui';
import { ConfirmSheet, Icon, LanguageList, Segmented, Sheet, Toggle } from './parts';
import { toast } from './toast';
import { promptInstall, usePwa } from './pwa';

/** True when the phone has a speech voice for this language (voices load asynchronously on some phones). */
function hasVoice(lang: Lang): boolean {
  if (typeof speechSynthesis === 'undefined') return false;
  const bcp = LANGS.find((l) => l.code === lang)?.bcp47.toLowerCase() ?? 'en-us';
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return true; // not loaded yet — assume yes and let speak() decide
  return voices.some((v) => {
    const vl = v.lang.replace('_', '-').toLowerCase();
    return vl === bcp || vl.startsWith(lang);
  });
}

export function Settings() {
  const t = useT();
  const { settings, update } = useSettings();
  const pwa = usePwa();
  const [langOpen, setLangOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');
  const cal = getCalibration();
  const current = LANGS.find((l) => l.code === settings.lang) ?? LANGS[0];

  const testVoice = () => {
    if (!hasVoice(settings.lang)) {
      setVoiceMsg(t('settings.noVoice'));
      return;
    }
    setVoiceMsg('');
    speak(t('settings.voiceSample'), settings.lang);
  };

  return (
    <Screen title={t('settings.title')} back="/">
      <section className="sk-group" aria-labelledby="set-lang">
        <h2 id="set-lang" className="sk-group__title">
          {t('settings.language')}
        </h2>
        <button type="button" className="sk-row sk-row--btn" aria-haspopup="dialog" onClick={() => setLangOpen(true)}>
          <Icon name="globe" />
          <span className="sk-row__text">
            <span className="sk-row__label" lang={current.code}>
              {current.native}
            </span>
            <span className="sk-row__hint">{t('lang.change')}</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
      </section>

      <section className="sk-group" aria-labelledby="set-voice">
        <h2 id="set-voice" className="sk-group__title">
          {t('settings.voiceGroup')}
        </h2>
        <Toggle label={t('settings.voice')} hint={t('settings.voiceHint')} checked={settings.voice} onChange={(voice) => update({ voice })} />
        <div className="sk-row">
          <Button variant="secondary" size="md" icon={<Icon name="speaker" size={20} />} onClick={testVoice}>
            {t('settings.testVoice')}
          </Button>
        </div>
        <p className="sk-row__hint sk-pad" role="status" aria-live="polite">
          {voiceMsg}
        </p>
      </section>

      <section className="sk-group" aria-labelledby="set-display">
        <h2 id="set-display" className="sk-group__title">
          {t('settings.display')}
        </h2>
        <div className="sk-row sk-row--stack">
          <span className="sk-row__label">
            {t('settings.textSize')}
          </span>
          <Segmented<'normal' | 'large'>
            label={t('settings.textSize')}
            value={settings.textSize}
            onChange={(textSize) => update({ textSize })}
            options={[
              { value: 'normal', label: <span className="sk-aa">{t('settings.textNormal')}</span> },
              { value: 'large', label: <span className="sk-aa sk-aa--lg">{t('settings.textLarge')}</span> },
            ]}
          />
        </div>
        <Toggle
          label={t('settings.contrast')}
          hint={t('settings.contrastHint')}
          checked={settings.contrast === 'high'}
          onChange={(on) => update({ contrast: on ? 'high' : 'normal' })}
        />
      </section>

      <section className="sk-group" aria-labelledby="set-work">
        <h2 id="set-work" className="sk-group__title">
          {t('settings.work')}
        </h2>
        <Toggle label={t('settings.chw')} hint={t('settings.chwHint')} checked={settings.chw} onChange={(chw) => update({ chw })} />
        <button type="button" className="sk-row sk-row--btn" onClick={() => navigate('/calibrate')}>
          <Icon name="ruler" />
          <span className="sk-row__text">
            <span className="sk-row__label">{t('settings.calibrate')}</span>
            <span className="sk-row__hint">{t('settings.calibrateHint')}</span>
          </span>
          <span className={`sk-tag ${cal?.method === 'card' ? 'sk-tag--ok' : ''}`}>
            {cal?.method === 'card' ? `✓ ${t('settings.calibrated')}` : t('settings.notCalibrated')}
          </span>
        </button>
        {pwa.canInstall && (
          <button type="button" className="sk-row sk-row--btn" onClick={() => void promptInstall()}>
            <Icon name="install" />
            <span className="sk-row__text">
              <span className="sk-row__label">{t('install.button')}</span>
              <span className="sk-row__hint">{t('install.hint')}</span>
            </span>
            <Icon name="chevron" size={18} />
          </button>
        )}
      </section>

      <section className="sk-group" aria-labelledby="set-data">
        <h2 id="set-data" className="sk-group__title">
          {t('settings.data')}
        </h2>
        <p className="sk-row__hint sk-pad">
          <Icon name="lock" size={16} className="sk-inline-icon" /> {t('settings.dataHint')}
        </p>
        <button type="button" className="sk-row sk-row--btn" onClick={() => navigate('/about')}>
          <Icon name="info" />
          <span className="sk-row__text">
            <span className="sk-row__label">{t('nav.about')}</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
        <button type="button" className="sk-row sk-row--btn sk-row--danger" onClick={() => setConfirm(true)}>
          <Icon name="trash" />
          <span className="sk-row__text">
            <span className="sk-row__label">{t('settings.deleteAll')}</span>
          </span>
        </button>
      </section>

      <p className="sk-version">
        SehatKit · {t('settings.version', { v: __APP_VERSION__ })}
      </p>

      <Sheet open={langOpen} onClose={() => setLangOpen(false)} title={t('lang.title')}>
        <LanguageList
          value={settings.lang}
          onPick={(lang) => {
            update({ lang });
            setLangOpen(false);
          }}
        />
      </Sheet>
      <ConfirmSheet
        open={confirm}
        title={t('settings.deleteTitle')}
        text={t('settings.deleteText')}
        confirmLabel={t('settings.deleteAll')}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          clearAll();
          setConfirm(false);
          toast(t('settings.deleted'));
        }}
      />
    </Screen>
  );
}
