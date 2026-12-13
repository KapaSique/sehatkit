import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { LANGS, useSettings } from './settings';
import type { Lang } from './types';

/**
 * Voice guidance for low-literacy users, using the device's built-in speech engine (works offline on most phones).
 * Silently does nothing when speech is unavailable, or when the engine's voices are known and none speaks the
 * language (reading Urdu text with an English voice would be gibberish).
 */
function bcp47(lang: Lang): string {
  return LANGS.find((l) => l.code === lang)?.bcp47 ?? 'en-US';
}

/** Best installed voice for `lang`: exact BCP-47 match first, then any voice of that language. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const bcp = bcp47(lang);
  return (
    voices.find((v) => v.lang.replace('_', '-') === bcp) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang))
  );
}

/**
 * Decide how to speak. Many engines (Chrome, Android) return an EMPTY voice list until 'voiceschanged' fires: then we
 * still speak, with only `lang` set, and let the engine pick its voice — otherwise the first instruction is silent.
 * Once voices are loaded, a non-English language without a matching voice is skipped.
 */
export function speechPlan(
  voices: readonly SpeechSynthesisVoice[],
  lang: Lang,
): { speak: false } | { speak: true; voice?: SpeechSynthesisVoice; lang: string } {
  const voice = pickVoice(voices, lang);
  if (voice) return { speak: true, voice, lang: voice.lang };
  if (voices.length > 0 && lang !== 'en') return { speak: false };
  return { speak: true, lang: bcp47(lang) };
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let waitingForVoices = false;

/** Installed voices; while the list is still empty, listen once for 'voiceschanged' to refresh it. */
function currentVoices(): SpeechSynthesisVoice[] {
  if (!cachedVoices.length) cachedVoices = speechSynthesis.getVoices();
  if (!cachedVoices.length && !waitingForVoices) {
    waitingForVoices = true;
    const refresh = () => {
      cachedVoices = speechSynthesis.getVoices();
      waitingForVoices = false;
    };
    if (typeof speechSynthesis.addEventListener === 'function') {
      speechSynthesis.addEventListener('voiceschanged', refresh, { once: true });
    } else {
      speechSynthesis.onvoiceschanged = refresh;
    }
  }
  return cachedVoices;
}

/* "Is SehatKit speaking right now?" — drives the orb. Set from the utterance's own start/end events
   (onboundary never fires on Android Chrome). A timeout backs up onend, which some engines drop. */
let speaking = false;
let current: SpeechSynthesisUtterance | null = null;
let safety: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setSpeaking(next: boolean): void {
  if (next === speaking) return;
  speaking = next;
  listeners.forEach((l) => l());
}

export function subscribeSpeaking(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isSpeaking(): boolean {
  return speaking;
}

/** True while an instruction is being read aloud. */
export function useSpeaking(): boolean {
  return useSyncExternalStore(subscribeSpeaking, isSpeaking, () => false);
}

export function speak(text: string, lang: Lang): void {
  if (typeof speechSynthesis === 'undefined' || !text) return;
  const plan = speechPlan(currentVoices(), lang);
  if (!plan.speak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (plan.voice) u.voice = plan.voice;
  u.lang = plan.lang;
  u.rate = 0.95;
  // Holding the utterance in `current` also keeps Chrome from garbage-collecting it mid-sentence.
  current = u;
  const done = () => {
    if (current !== u) return;
    current = null;
    clearTimeout(safety);
    setSpeaking(false);
  };
  u.onstart = () => {
    if (current !== u) return;
    clearTimeout(safety);
    safety = setTimeout(done, 2000 + text.length * 120);
    setSpeaking(true);
  };
  u.onend = done;
  u.onerror = done;
  speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  current = null;
  clearTimeout(safety);
  setSpeaking(false);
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
