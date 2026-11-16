import { useEffect, useState } from "react";

export function speak(text: string, rate = 0.85) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = rate;
  utterance.pitch = 1.1;
  const voices = window.speechSynthesis.getVoices();
  const enVoice = voices.find(
    (v) => v.lang.startsWith("en") && v.name.includes("Female")
  ) || voices.find((v) => v.lang.startsWith("en"));
  if (enVoice) utterance.voice = enVoice;
  window.speechSynthesis.speak(utterance);
}

/** Speak a letter and then its example word, with a clear pause between them */
export function speakLetterAndWord(letter: string, word: string, rate = 0.8) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();

  const voices = window.speechSynthesis.getVoices();
  const enVoice = voices.find(
    (v) => v.lang.startsWith("en") && v.name.includes("Female")
  ) || voices.find((v) => v.lang.startsWith("en"));

  const u1 = new SpeechSynthesisUtterance(letter);
  u1.lang = "en-US";
  u1.rate = rate;
  u1.pitch = 1.1;
  if (enVoice) u1.voice = enVoice;

  const u2 = new SpeechSynthesisUtterance(word);
  u2.lang = "en-US";
  u2.rate = rate;
  u2.pitch = 1.1;
  if (enVoice) u2.voice = enVoice;

  u1.onend = () => {
    setTimeout(() => {
      window.speechSynthesis.speak(u2);
    }, 600);
  };

  window.speechSynthesis.speak(u1);
}

/** The device's Hebrew voice, if it has one ("iw" is Hebrew's old code; Android writes he_IL with an underscore). */
export function hebrewVoice(): SpeechSynthesisVoice | undefined {
  if (!("speechSynthesis" in window)) return undefined;
  return window.speechSynthesis.getVoices().find((v) => /^(he|iw)([-_]|$)/i.test(v.lang));
}

/**
 * Speaks `text` in Hebrew; silent when the device has no Hebrew voice.
 * `queue` waits for what is already being said (e.g. "כל הכבוד") instead of cutting it off.
 */
export function speakHebrew(text: string, { queue = false } = {}) {
  const voice = hebrewVoice();
  if (!voice) return;
  if (!queue) window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "he-IL";
  utterance.voice = voice;
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}

/** Whether the device has a Hebrew voice, updated when voices load after the page (browsers announce them with "voiceschanged"). */
export function useHebrewVoice(): boolean {
  const [has, setHas] = useState(() => !!hebrewVoice());
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setHas(!!hebrewVoice());
    update();
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  return has;
}
