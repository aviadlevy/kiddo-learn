// The one-off release top-up of #150: run once, right after deploying Sticker Points (#151), against the real Family.
// 1. Dry run: shows each Child's Stickers before and after, and saves that plan to --plan.
//      KIDDO_PARENT_CODE=<Parent Code> npx vite-node scripts/sticker-top-up.ts --url=<kiddo URL> --plan=<file>
// 2. Once the plan is approved, writes exactly it; writing the same plan again changes nothing (the server only raises a total).
//      KIDDO_PARENT_CODE=<Parent Code> npx vite-node scripts/sticker-top-up.ts --url=<kiddo URL> --plan=<file> --write
// The Parent Code comes from the environment so it stays out of the arguments and the output.
// shortcut: the top-up rides on the Daily Activity write, so it also keeps an empty day tally under `release-top-up` (pruned after 90 days) and takes one of the Child's 50 device slots; fine for a one-off.
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { TOP_UP_DEVICE, oldStickers, topUp } from "./stickerTopUp";
import { stickersFor } from "../src/stickers/stickers";
import { localDate } from "../src/family/dates";

interface ChildRead { child: { id: string; nickname: string }; correctTotals?: Record<string, number> }
/** One Child's line of the plan: their Points now, and the total the top-up device gets. */
interface PlannedTopUp { childId: string; nickname: string; points: number; topUp: number }

const { values } = parseArgs({ options: { url: { type: "string" }, plan: { type: "string" }, write: { type: "boolean", default: false } } });
const code = process.env.KIDDO_PARENT_CODE;
if (!code || !values.url || !values.plan) throw new Error("Needs KIDDO_PARENT_CODE, --url and --plan");
const headers = { Authorization: `Bearer ${code}`, "content-type": "application/json" };

async function readChildren(): Promise<ChildRead[]> {
  const res = await fetch(`${values.url}/api/family`, { headers });
  if (!res.ok) throw new Error(`Family read failed: ${res.status} ${await res.text()}`);
  const family = (await res.json()) as { role: string; children: ChildRead[] };
  if (family.role !== "parent") throw new Error("That code isn't a Parent Code");
  return family.children;
}

const sum = (totals: Record<string, number> = {}) => Object.values(totals).reduce((a, b) => a + b, 0);

if (!values.write) {
  const children = await readChildren();
  const plan: PlannedTopUp[] = children.map(({ child, correctTotals = {} }) => ({ childId: child.id, nickname: child.nickname, points: sum(correctTotals), topUp: topUp(correctTotals) }));
  console.table(children.map(({ correctTotals = {} }, i) => ({
    child: plan[i].nickname, points: plan[i].points, "old rule": oldStickers(correctTotals), "new price, no top-up": stickersFor(plan[i].points),
    "top-up": plan[i].topUp, after: stickersFor(plan[i].points - (correctTotals[TOP_UP_DEVICE] ?? 0) + plan[i].topUp),
  })));
  writeFileSync(values.plan, JSON.stringify(plan, null, 2));
  console.log(`Dry run: nothing written. Plan saved to ${values.plan}; add --write to apply it.`);
} else {
  const plan = JSON.parse(readFileSync(values.plan, "utf8")) as PlannedTopUp[];
  for (const { childId, nickname, topUp: correctTotal } of plan.filter((p) => p.topUp > 0)) {
    const body = JSON.stringify({ deviceId: TOP_UP_DEVICE, childId, date: localDate(), levels: {}, rounds: {}, mistakes: {}, correctTotal });
    const res = await fetch(`${values.url}/api/family/activity`, { method: "PUT", headers, body });
    if (!res.ok) throw new Error(`Top-up for ${nickname} failed: ${res.status} ${await res.text()}`);
  }
  console.table((await readChildren()).map(({ child, correctTotals }) => ({ child: child.nickname, points: sum(correctTotals), stickers: stickersFor(sum(correctTotals)) })));
}
