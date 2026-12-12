import { describe, expect, it } from 'vitest';
import { pickVoice, speechPlan } from './voice';

const voice = (lang: string, name = lang) => ({ lang, name, default: false, localService: true, voiceURI: name }) as SpeechSynthesisVoice;

describe('speech voice choice', () => {
  it('speaks with only the language set while the voice list is still empty (before voiceschanged)', () => {
    expect(speechPlan([], 'ur')).toEqual({ speak: true, lang: 'ur-PK' });
    expect(speechPlan([], 'en')).toEqual({ speak: true, lang: 'en-US' });
  });

  it('uses a matching voice when one is installed', () => {
    const ur = voice('ur_PK');
    const plan = speechPlan([voice('en-US'), ur], 'ur');
    expect(plan).toEqual({ speak: true, voice: ur, lang: 'ur_PK' });
    expect(pickVoice([voice('sw-TZ')], 'sw')?.lang).toBe('sw-TZ');
  });

  it('stays silent for a non-English language when voices are loaded and none matches', () => {
    expect(speechPlan([voice('en-US'), voice('fr-FR')], 'hi')).toEqual({ speak: false });
  });

  it('still speaks English without an exact English voice', () => {
    expect(speechPlan([voice('fr-FR')], 'en')).toEqual({ speak: true, lang: 'en-US' });
  });
});
