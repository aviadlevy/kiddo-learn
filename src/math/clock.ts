const HOURS = ["אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר", "אחת עשרה", "שתים עשרה"];

/** A whole hour 1-12 in Hebrew words, as in "השעה שלוש". */
export const sayHour = (hour: number) => HOURS[hour - 1];

/** Degrees clockwise from 12 of a point at (dx, dy) from the clock's centre, screen-style (y grows downwards). */
const degreesAt = (dx: number, dy: number) => (Math.atan2(dx, -dy) * 180) / Math.PI;

/** Degrees between two angles, the short way round. */
const apart = (a: number, b: number) => Math.min(Math.abs(a - b) % 360, 360 - (Math.abs(a - b) % 360));

/** The whole hour nearest a point at (dx, dy) from the clock's centre. */
export const hourAt = (dx: number, dy: number) => (Math.round(degreesAt(dx, dy) / 30) + 12) % 12 || 12;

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

/** Hands closer than this many degrees are told apart by how far from the centre the touch is. */
const OVERLAP_DEGREES = 20;
/** Between the short hand's tip (48) and the long hand's (70), in clock-face units. */
const SHORT_HAND_REACH = 59;

/**
 * The hand a touch at (dx, dy), `distance` clock-face units from the centre, grabs: the one nearer by angle,
 * or, when the hands overlap, the short hand near the centre and the long hand further out.
 */
export function grabbedHand(time: Time, dx: number, dy: number, distance: number): "hour" | "minute" {
  const angles = handAngles(time);
  if (apart(angles.hour, angles.minute) < OVERLAP_DEGREES) return distance < SHORT_HAND_REACH ? "hour" : "minute";
  const at = degreesAt(dx, dy);
  return apart(at, angles.hour) < apart(at, angles.minute) ? "hour" : "minute";
}

/** The short hand dragged to a point: the whole hour it would be drawn at there, keeping the minutes (at 3:45 it sits past the 3). */
export const dragHour = (time: Time, dx: number, dy: number): Time =>
  ({ ...time, hour: (Math.round((degreesAt(dx, dy) - time.minute / 2) / 30) + 12) % 12 || 12 });
