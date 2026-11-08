/** Calendar days as YYYY-MM-DD, shared by the app and the sync server. */

/** Whether `v` is a real calendar date as YYYY-MM-DD (so not 2026-02-30). */
export function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const time = Date.parse(`${v}T00:00:00Z`);
  // Date.parse rolls an impossible day over into the next month, so the date must read back the same.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(v);
}

/** A day on this device's clock, as YYYY-MM-DD. */
export const localDate = (time = new Date()) =>
  [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((n, i) => String(n).padStart(i ? 2 : 4, "0")).join("-");
