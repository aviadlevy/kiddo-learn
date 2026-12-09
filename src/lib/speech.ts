import { useEffect, useState } from "react";

const WAIT_STEP_MS = 100;
// A browser can leave `speaking` stuck on; past this he speaks anyway rather than never.
const WAIT_MAX_MS = 10_000;
let pandi: HTMLAudioElement | null = null;
let waiting: number | undefined;
/** Speech queued behind his line: said when it ends, dropped when he's stopped (a newer line, a Word, leaving a round). */
let afterPandi: (() => void) | null = null;
/** Letters' letter, whose end starts its word after a pause: unhooked when speech is stopped, so the word doesn't follow. */
let letterThenWord: SpeechSynthesisUtterance | null = null;
let wordTimer: number | undefined;

/** Device speech in progress, or queued to start. */
const deviceTalking = () => "speechSynthesis" in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending);

const pandiTalking = () => !!pandi && !pandi.paused && !pandi.ended;

/**
 * Plays Pandi's rendered voice (only sayLine calls it) as the one voice talking: his earlier line stops, and so does
 * device speech. With `waitForSpeech` (a line he says by himself) it first waits for what's being said to finish instead,
 * device speech or his own earlier line.
 */
export function playPandi(audio: HTMLAudioElement, { waitForSpeech = false } = {}) {
  window.clearTimeout(waiting);
  if (!waitForSpeech) stopPandi();
  const started = Date.now();
  const play = () => {
    if (waitForSpeech && (deviceTalking() || pandiTalking()) && Date.now() - started < WAIT_MAX_MS) {
      waiting = window.setTimeout(play, WAIT_STEP_MS);
      return;
    }
    stopPandi();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    pandi = audio;
    // Ended, or failed to load: what was queued behind him is said either way.
    audio.onended = audio.onerror = () => {
      const next = afterPandi;
      afterPandi = null;
      next?.();
    };
    audio.currentTime = 0;
    // An iPhone refuses audio not started by a tap: he stays silent then, with no fallback to the device voice.
    audio.play()?.catch(() => {});
  };
  play();
}

/** Stops Pandi's voice, or his line still waiting to start: a Word is never said over him, and leaving a round silences him. */
export function stopPandi() {
  window.clearTimeout(waiting);
  waiting = undefined;
  afterPandi = null;
  pandi?.pause();
  pandi = null;
}

/** Silences everything being said, device speech and Pandi, and what is queued behind it. */
export function stopSpeech() {
  stopPandi();
  if (letterThenWord) letterThenWord.onend = null;
  letterThenWord = null;
  window.clearTimeout(wordTimer);
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function speak(text: string, rate = 0.85) {
  if (!("speechSynthesis" in window)) return;
  stopSpeech();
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
  stopSpeech();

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
    letterThenWord = null;
    wordTimer = window.setTimeout(() => {
      window.speechSynthesis.speak(u2);
    }, 600);
  };
  letterThenWord = u1;

  window.speechSynthesis.speak(u1);
}

/** The device's Hebrew voice, if it has one ("iw" is Hebrew's old code; Android writes he_IL with an underscore). */
export function hebrewVoice(): SpeechSynthesisVoice | undefined {
  if (!("speechSynthesis" in window)) return undefined;
  return window.speechSynthesis.getVoices().find((v) => /^(he|iw)([-_]|$)/i.test(v.lang));
}

const SHEVA = "\u05B0";
const HIRIQ = "\u05B4";

/** "ל-3" is read as the letter name "lamed": a vowel mark and no hyphen make the voice join it to the number ("לְ3" = "le-3", "מִ8" = "mi-8"). */
export function joinPrefixToNumber(text: string): string {
  return text.replace(/(^|\s)([למ])-(?=\d)/g, (_, space: string, prefix: string) => space + prefix + (prefix === "ל" ? SHEVA : HIRIQ));
}

/**
 * Speaks `text` in Hebrew; silent when the device has no Hebrew voice.
 * `queue` waits for what is already being said, by the device or by Pandi (e.g. his "כל הכבוד!"), instead of cutting it off.
 */
export function speakHebrew(text: string, { queue = false } = {}) {
  const voice = hebrewVoice();
  if (!voice) return;
  const utterance = new SpeechSynthesisUtterance(joinPrefixToNumber(text));
  utterance.lang = "he-IL";
  utterance.voice = voice;
  utterance.rate = 0.9;
  if (queue && pandiTalking()) {
    afterPandi = () => window.speechSynthesis.speak(utterance);
    return;
  }
  stopPandi();
  if (!queue) window.speechSynthesis.cancel();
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
