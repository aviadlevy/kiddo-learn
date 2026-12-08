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
  /** Device speech in progress: an automatic line of Pandi's waits while it's true. */
  speaking = false;
  pending = false;
  /** Pandi's lines played from his files, by line id, in order; and how often his audio was stopped. */
  played: string[] = [];
  pauses = 0;
  /** His audio playing now, if any. */
  playing: HTMLMediaElement | null = null;
  /** His line playing to its end, as the browser announces it. */
  finish() {
    const audio = this.playing!;
    this.playing = null;
    act(() => {
      Object.defineProperty(audio, "paused", { value: true, configurable: true });
      audio.dispatchEvent(new Event("pause"));
      audio.dispatchEvent(new Event("ended"));
    });
  }
  /** What his audio's play() returns: an iPhone refusing audio outside a tap rejects it. */
  playResult = (): Promise<void> => Promise.resolve();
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

const media = HTMLMediaElement.prototype;
const { play, pause } = media;

/** Puts a fresh fake speech API on `window`, and records Pandi's audio; call in beforeEach, with `removeFakeSpeech` in afterEach. */
export function installFakeSpeech(): FakeSpeech {
  const speech = new FakeSpeech();
  Object.assign(window, { speechSynthesis: speech, SpeechSynthesisUtterance: FakeUtterance });
  media.play = function (this: HTMLMediaElement) {
    speech.played.push(this.src.split("/").pop()!.replace(/\.m4a.*$/, ""));
    Object.defineProperty(this, "paused", { value: false, configurable: true });
    speech.playing = this;
    return speech.playResult();
  };
  media.pause = function (this: HTMLMediaElement) {
    speech.pauses++;
    if (speech.playing === this) speech.playing = null;
    Object.defineProperty(this, "paused", { value: true, configurable: true });
    this.dispatchEvent(new Event("pause"));
  };
  return speech;
}

export function removeFakeSpeech() {
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
  Object.assign(media, { play, pause });
}
