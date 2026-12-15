import { useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import {
  ALargeSmall,
  Check,
  ChevronRight,
  Contrast,
  Globe,
  Info,
  Lock,
  MonitorDown,
  Ruler,
  Stethoscope,
  Trash2,
  Volume2,
} from 'lucide-react';
import { getCalibration } from '../core/calibration';
import { navigate } from '../core/router';
import { LANGS, useSettings } from '../core/settings';
import { clearAll } from '../core/store';
import type { Lang } from '../core/types';
import { speak } from '../core/voice';
import { useT } from '../i18n';
import { Screen } from '../ui';
import { STROKE } from '../ui/icons';
import { Segmented, Toggle } from './controls';
import { LanguageList } from './LanguageList';
import { LogoMark } from './LogoMark';
import { ConfirmSheet, Sheet } from './sheets';
import { toast } from './toast';
import { useChangeLang } from './useChangeLang';
import { promptInstall, usePwa } from './pwa';
import './shell.css';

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

const glyph = { size: 20, strokeWidth: STROKE, 'aria-hidden': true } as const;
const chevron = <ChevronRight className="sk-flip" size={18} strokeWidth={STROKE} aria-hidden="true" />;

export function Settings() {
  const t = useT();
  const { settings, update } = useSettings();
  const changeLang = useChangeLang();
  const pwa = usePwa();
  const [langOpen, setLangOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');
  const cal = getCalibration();
  const calibrated = cal?.method === 'card';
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
      <div className="sk-set">
        <Group id="set-lang" title={t('settings.language')}>
          <Row
            icon={<Globe {...glyph} />}
            label={<span lang={current.code}>{current.native}</span>}
            hint={t('lang.change')}
            end={chevron}
            aria-haspopup="dialog"
            onClick={() => setLangOpen(true)}
          />
        </Group>

        <Group id="set-voice" title={t('settings.voiceGroup')}>
          <Toggle
            icon={<Volume2 {...glyph} />}
            label={t('settings.voice')}
            hint={t('settings.voiceHint')}
            checked={settings.voice}
            onChange={(voice) => update({ voice })}
          />
          <div className="sk-set__under">
            <span>
              <Button
                label={t('settings.testVoice')}
                variant="secondary"
                size="md"
                icon={<Volume2 {...glyph} size={18} />}
                onClick={testVoice}
              />
            </span>
            <Text
              type="supporting"
              color="secondary"
              display="block"
              textWrap="pretty"
              className="sk-set__live"
              {...({ as: 'p', role: 'status', 'aria-live': 'polite' } as object)}
            >
              {voiceMsg}
            </Text>
          </div>
        </Group>

        <Group id="set-display" title={t('settings.display')}>
          <div className="sk-set__row sk-set__row--static">
            <span className="sk-shico" aria-hidden="true">
              <ALargeSmall {...glyph} />
            </span>
            <span className="sk-set__text">
              <Text type="label">{t('settings.textSize')}</Text>
            </span>
          </div>
          <div className="sk-set__under">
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
            icon={<Contrast {...glyph} />}
            label={t('settings.contrast')}
            hint={t('settings.contrastHint')}
            checked={settings.contrast === 'high'}
            onChange={(on) => update({ contrast: on ? 'high' : 'normal' })}
          />
        </Group>

        <Group id="set-work" title={t('settings.work')}>
          <Toggle
            icon={<Stethoscope {...glyph} />}
            label={t('settings.chw')}
            hint={t('settings.chwHint')}
            checked={settings.chw}
            onChange={(chw) => update({ chw })}
          />
          <Row
            icon={<Ruler {...glyph} />}
            label={t('settings.calibrate')}
            hint={t('settings.calibrateHint')}
            end={
              <Token
                size="sm"
                color={calibrated ? 'green' : 'default'}
                label={calibrated ? t('settings.calibrated') : t('settings.notCalibrated')}
                icon={calibrated ? <Check size={14} strokeWidth={2.25} aria-hidden="true" /> : undefined}
              />
            }
            onClick={() => navigate('/calibrate')}
          />
          {pwa.canInstall && (
            <Row
              icon={<MonitorDown {...glyph} />}
              label={t('install.button')}
              hint={t('install.hint')}
              end={chevron}
              onClick={() => void promptInstall()}
            />
          )}
        </Group>

        <Group
          id="set-data"
          title={t('settings.data')}
          note={
            <span className="sk-set__note">
              <Lock size={15} strokeWidth={STROKE} aria-hidden="true" />
              <Text type="supporting" color="secondary">
                {t('settings.dataHint')}
              </Text>
            </span>
          }
        >
          <Row icon={<Info {...glyph} />} label={t('nav.about')} end={chevron} onClick={() => navigate('/about')} />
          <Row icon={<Trash2 {...glyph} />} label={t('settings.deleteAll')} danger onClick={() => setConfirm(true)} />
        </Group>

        <p className="sk-set__version">
          <LogoMark size={20} />
          <Text type="supporting" color="secondary" hasTabularNumbers>
            SehatKit · {t('settings.version', { v: __APP_VERSION__ })}
          </Text>
        </p>
      </div>

      <Sheet open={langOpen} onClose={() => setLangOpen(false)} title={t('lang.title')}>
        <LanguageList
          value={settings.lang}
          onPick={(lang) => {
            void changeLang(lang);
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

/** A titled settings group: a quiet label over one card of rows. */
function Group({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="sk-set__group" aria-labelledby={id}>
      <Text type="label" color="secondary" className="sk-set__title" as="h2" id={id}>
        {title}
      </Text>
      {note}
      <Card padding={0} {...({ className: 'sk-set__card' } as object)}>
        {children}
      </Card>
    </section>
  );
}

/** One tappable settings row: glyph tile, label and hint, trailing chevron or status. */
function Row({
  icon,
  label,
  hint,
  end,
  danger,
  onClick,
  ...aria
}: {
  icon: ReactNode;
  label: ReactNode;
  hint?: string;
  end?: ReactNode;
  danger?: boolean;
  onClick: () => void;
  'aria-haspopup'?: 'dialog';
}) {
  return (
    <button type="button" className={`sk-set__row ${danger ? 'sk-set__row--danger' : ''}`} onClick={onClick} {...aria}>
      <span className={`sk-shico ${danger ? 'sk-shico--danger' : ''}`} aria-hidden="true">
        {icon}
      </span>
      <span className="sk-set__text">
        <Text type="label" color="inherit">
          {label}
        </Text>
        {hint && (
          <Text type="supporting" color="secondary" textWrap="pretty">
            {hint}
          </Text>
        )}
      </span>
      {end && <span className="sk-set__end">{end}</span>}
    </button>
  );
}
