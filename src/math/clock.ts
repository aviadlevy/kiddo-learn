const HOURS = ["אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר", "אחת עשרה", "שתים עשרה"];

/** A whole hour 1-12 in Hebrew words, as in "השעה שלוש". */
export const sayHour = (hour: number) => HOURS[hour - 1];

/** The whole hour nearest a point at (dx, dy) from the clock's centre, screen-style (y grows downwards). */
export function hourAt(dx: number, dy: number): number {
  const degreesFrom12 = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return (Math.round(degreesFrom12 / 30) + 12) % 12 || 12;
}
