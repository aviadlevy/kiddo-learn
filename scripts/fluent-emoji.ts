// Adds the Fluent Emoji 3D picture (MIT, github.com/microsoft/fluentui-emoji) of every emoji in src/stickers/emoji.json
// that has none yet in src/stickers/art/, as a 160px WebP like the Stickers'. Run it after adding an emoji to the map:
//   npx vite-node scripts/fluent-emoji.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { artId } from "../src/stickers/art";

const RAW = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets";
const map: Record<string, string> = JSON.parse(readFileSync("src/stickers/emoji.json", "utf8"));

/** The 3D PNG of a Fluent folder; one with skin tones keeps its Default one. */
async function fetchPng(folder: string): Promise<Buffer> {
  const file = folder.toLowerCase().replaceAll(" ", "_");
  for (const tail of [`3D/${file}_3d.png`, `Default/3D/${file}_3d_default.png`]) {
    const res = await fetch(`${RAW}/${encodeURIComponent(folder)}/${tail}`);
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  }
  throw new Error(`No Fluent 3D picture in assets/${folder}`);
}

for (const folder of new Set(Object.values(map))) {
  const out = `src/stickers/art/${artId(folder)}.webp`;
  if (existsSync(out)) continue;
  writeFileSync(out, await sharp(await fetchPng(folder)).resize(160, 160).webp().toBuffer());
  console.log("added", out);
}
