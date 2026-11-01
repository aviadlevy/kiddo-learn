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
