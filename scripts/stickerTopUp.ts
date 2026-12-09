/** The one-off release top-up of #150: pure rules. Children keep the Stickers the old rule (one per 25 correct answers) gave them. */
import { TOTAL_STICKERS, pointsFor } from "../src/stickers/stickers";

/** The device id the top-up is written under, beside the Child's real devices; the server sums it with them. */
export const TOP_UP_DEVICE = "release-top-up";

const OLD_PRICE = 25;

/** The Child's total over their real devices, leaving out an earlier top-up. */
const devicesTotal = (totals: Record<string, number>) =>
  Object.entries(totals).reduce((sum, [device, total]) => (device === TOP_UP_DEVICE ? sum : sum + total), 0);

/** The Stickers the old rule gave for the Child's device totals. */
export const oldStickers = (totals: Record<string, number>) => Math.min(Math.floor(devicesTotal(totals) / OLD_PRICE), TOTAL_STICKERS);

/** The Points the top-up device holds so the new price gives the Child their old Sticker count. */
export const topUp = (totals: Record<string, number>) => Math.max(0, pointsFor(oldStickers(totals)) - devicesTotal(totals));
