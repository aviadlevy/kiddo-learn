import { act } from "@testing-library/react";

const voice = (lang: string, name: string) => ({ lang, name }) as SpeechSynthesisVoice;

// Voice lists as real devices report them (speechSynthesis.getVoices()). Android writes the language
// with an underscore, Apple with a hyphen: a voice made up by hand hides that difference.
/** Chrome on Android (Google TTS), captured 2026-11: a slice of the list, Hebrew among other languages. */
export const ANDROID_HEBREW = voice("he_IL", "Hebrew Israel");
export const ANDROID_VOICES = [
  voice("bn_BD", "Bangla Bangladesh"), voice("en_US", "English United States"), voice("es_ES", "Spanish Spain"),
  voice("fil_PH", "Filipino Philippines"), voice("hi_IN", "Hindi India"), ANDROID_HEBREW, voice("hr_HR", "Croatian Croatia"),
];
/** Safari and Chrome on iOS and macOS. */
export const APPLE_HEBREW = voice("he-IL", "Carmit");
export const APPLE_ENGLISH = voice("en-US", "Samantha");

/** The browser's speech API, stubbed: what was spoken, in which language and voice. */
export class FakeSpeech extends EventTarget {
  voices: SpeechSynthesisVoice[] = [];
  spoken: { text: string; lang: string; voice: SpeechSynthesisVoice | null }[] = [];
  getVoices = () => this.voices;
  cancels = 0;
  cancel = () => { this.cancels++; };
  speak = (u: SpeechSynthesisUtterance) => { this.spoken.push({ text: u.text, lang: u.lang, voice: u.voice }); };
  /** Voices arriving after the page loaded, as browsers announce them. */
  load(voices: SpeechSynthesisVoice[]) {
    this.voices = voices;
    act(() => { this.dispatchEvent(new Event("voiceschanged")); });
  }
  texts = () => this.spoken.map((s) => s.text);
}

class FakeUtterance {
  lang = "";
  rate = 1;
  pitch = 1;
  voice: SpeechSynthesisVoice | null = null;
  onend: (() => void) | null = null;
  constructor(public text: string) {}
}

/** Puts a fresh fake speech API on `window`; call in beforeEach, with `removeFakeSpeech` in afterEach. */
export function installFakeSpeech(): FakeSpeech {
  const speech = new FakeSpeech();
  Object.assign(window, { speechSynthesis: speech, SpeechSynthesisUtterance: FakeUtterance });
  return speech;
}

export function removeFakeSpeech() {
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
}
