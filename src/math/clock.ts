const HOURS = ["אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר", "אחת עשרה", "שתים עשרה"];

/** A whole hour 1-12 in Hebrew words, as in "השעה שלוש". */
export const sayHour = (hour: number) => HOURS[hour - 1];

/** The whole hour nearest a point at (dx, dy) from the clock's centre, screen-style (y grows downwards). */
export function hourAt(dx: number, dy: number): number {
  const degreesFrom12 = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return (Math.round(degreesFrom12 / 30) + 12) % 12 || 12;
}

/** A time on a 12-hour clock face: hour 1-12, minute 0-55 in steps of 5. */
export interface Time {
  hour: number;
  minute: number;
}

/** The time as digits, e.g. "3:05". */
export const formatTime = ({ hour, minute }: Time) => `${hour}:${String(minute).padStart(2, "0")}`;

/** "3:05" back to a Time. */
export function parseTime(text: string): Time {
  const [hour, minute] = text.split(":").map(Number);
  return { hour, minute };
}

const PAST = ["", " וחמישה", " ועשרה", " ורבע", " ועשרים", " ועשרים וחמישה", " וחצי"];
const TO = ["עשרים וחמישה", "עשרים", "רבע", "עשרה", "חמישה"];

/** The time as said every day: "שלוש ורבע" up to half past, then "רבע לארבע". */
export const sayTime = ({ hour, minute }: Time) =>
  minute <= 30 ? sayHour(hour) + PAST[minute / 5] : `${TO[minute / 5 - 7]} ל${sayHour((hour % 12) + 1)}`;

/** The five minutes nearest a point at (dx, dy) from the clock's centre: the hour marks are five minutes apart. */
export const minuteAt = (dx: number, dy: number) => (hourAt(dx, dy) % 12) * 5;

/** Each hand's angle in degrees clockwise from 12; the short hand moves on between hours as the minutes pass. */
export const handAngles = ({ hour, minute }: Time) => ({ hour: (hour % 12) * 30 + minute / 2, minute: minute * 6 });

/** `minutes` later (earlier if negative), around the clock. */
export function addMinutes({ hour, minute }: Time, minutes: number): Time {
  const total = ((((hour % 12) * 60 + minute + minutes) % 720) + 720) % 720;
  return { hour: Math.floor(total / 60) || 12, minute: total % 60 };
}

/** The long hand dragged to `minute` the short way round, so crossing 12 moves the hour on or back. */
export const dragMinute = (time: Time, minute: number) => addMinutes(time, ((minute - time.minute + 90) % 60) - 30);
