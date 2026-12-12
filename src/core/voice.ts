import { useCallback, useEffect } from 'react';
import { LANGS, useSettings } from './settings';
import type { Lang } from './types';

/**
 * Voice guidance for low-literacy users, using the device's built-in speech engine (works offline on most phones).
 * Silently does nothing when speech or a voice for the language is unavailable.
 */
function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined;
  const bcp = LANGS.find((l) => l.code === lang)?.bcp47 ?? 'en-US';
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.replace('_', '-') === bcp) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang))
  );
}

export function speak(text: string, lang: Lang): void {
  if (typeof speechSynthesis === 'undefined' || !text) return;
  const voice = pickVoice(lang);
  if (!voice && lang !== 'en') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? 'en-US';
  u.rate = 0.95;
  speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

/** Returns speak(text) bound to current language; no-op when voice guidance is off. */
export function useSpeak(): (text: string) => void {
  const { settings } = useSettings();
  useEffect(() => stopSpeaking, []);
  return useCallback(
    (text: string) => {
      if (settings.voice) speak(text, settings.lang);
    },
    [settings.voice, settings.lang],
  );
}

/** Speak `text` whenever it changes (e.g. each new instruction screen). */
export function useSpeakOnChange(text: string | undefined): void {
  const say = useSpeak();
  useEffect(() => {
    if (text) say(text);
  }, [text, say]);
}
