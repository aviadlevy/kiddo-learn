import { pick, randomInt, type Topic } from "../exercise";

const time = (hour: number) => `${hour}:00`;

/** Grade 1: reading a clock at a whole hour (1:00-12:00), choosing from three times. */
export const whatTime: Topic = {
  id: "what-time",
  name: "מה השעה?",
  emoji: "🕐",
  kind: "choice",
  generate(random) {
    const hour = randomInt(random, 1, 12);
    const others = Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => h !== hour);
    const wrong1 = pick(random, others);
    const wrong2 = pick(random, others.filter((h) => h !== wrong1));
    const choices = [wrong1, wrong2].map(time);
    choices.splice(randomInt(random, 0, 2), 0, time(hour));
    return { kind: "choice", show: "מה השעה?", spoken: "מה השעה?", clock: hour, choices, answer: time(hour) };
  },
};
