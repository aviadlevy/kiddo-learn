import { pick, randomInt, type ChoiceExercise, type Random, type Topic } from "../exercise";
import { addMinutes, formatTime, sayTime, type Time } from "../clock";

/** A time on the clock every five minutes, 1:00-12:55. */
const randomTime = (random: Random): Time => ({ hour: randomInt(random, 1, 12), minute: randomInt(random, 0, 11) * 5 });

/**
 * Three distinct times, `time` among them at a random place. The wrong ones are the slips a Child makes:
 * the same hour with other minutes, the hands swapped, the hour before or after.
 */
function timeChoices(random: Random, time: Time): Pick<ChoiceExercise, "choices" | "answer"> {
  const answer = formatTime(time);
  const sameHour = (minutes: number) => ({ hour: time.hour, minute: (time.minute + minutes + 60) % 60 });
  const swapped = { hour: time.minute / 5 || 12, minute: (time.hour % 12) * 5 };
  const slips = [sameHour(5), sameHour(-5), sameHour(30), swapped, addMinutes(time, 60), addMinutes(time, -60)].map(formatTime);
  const wrong = [...new Set(slips)].filter((t) => t !== answer);
  const wrong1 = pick(random, wrong);
  const choices = [wrong1, pick(random, wrong.filter((t) => t !== wrong1))];
  choices.splice(randomInt(random, 0, 2), 0, answer);
  return { choices, answer };
}

/** Grades 1-3: reading a clock every five minutes, choosing from three times. */
export const whatTime: Topic = {
  id: "what-time",
  name: "מה השעה?",
  emoji: "🕐",
  kind: "choice",
  generate(random) {
    const clock = randomTime(random);
    return { kind: "choice", show: "מה השעה?", spoken: "מה השעה?", clock, ...timeChoices(random, clock) };
  },
};

/** Grades 1-3: setting both hands of a clock to a time shown in digits. */
export const setClock: Topic = {
  id: "set-clock",
  name: "כוונו את השעון",
  emoji: "🕒",
  kind: "clock",
  generate(random) {
    const answer = randomTime(random);
    return { kind: "clock", prompt: "כוונו את השעון", show: formatTime(answer), spoken: `הזיזו את השעון ל${sayTime(answer)}`, answer };
  },
};

/** Grades 1-3: picking, of three clocks, the one showing a time in digits. */
export const matchClock: Topic = {
  id: "match-clock",
  name: "התאימו שעון",
  emoji: "⏰",
  kind: "choice",
  generate(random) {
    const time = randomTime(random);
    return {
      kind: "choice", prompt: "איזה שעון מראה", show: formatTime(time), spoken: `איזה שעון מראה ${sayTime(time)}?`,
      clockChoices: true, ...timeChoices(random, time),
    };
  },
};
