// Reads worksheet photos with tesseract.js on this machine, the way the app reads them on the phone.
//
// Record a fixture for src/photoRows.test.ts (the committed one was recorded at full size, before #13, with --size=none):
//   npx vite-node scripts/ocr-fixture.ts record test-fixtures/worksheet-classroom-objects.jpg [--size=none] > test-fixtures/worksheet-classroom-objects.ocr.json
// Measure rows read correctly for each setting, on every test-fixtures/*.jpg that has a .rows.json (its true [English, Hebrew] rows):
//   npx vite-node scripts/ocr-fixture.ts measure [--data=best_int,fast] [--psm=11,3,6] [--cleanup=none,gray,stretch,threshold] [--size=none,800] (long side in pixels; none = as taken) [--variant=photo,tilted,dim,blurred,12mp]
// Each axis defaults to the app's setting (see src/lib/ocr.ts); pass several values to compare them.
import { readdirSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { createWorker, OEM, type Worker } from "tesseract.js";
import { cleanImage } from "./cleanImage";
import { OCR, wordsOf } from "../src/lib/ocr";
import { photoRows, type OcrWord } from "../src/lib/photoRows";
import { vocabularyWords } from "../src/data/learningData";

/** Language data: tesseract.js's default (Tesseract's accuracy-trained model, quantised to integers), and Tesseract's fast model.
 * Tesseract's float accuracy-trained model (tessdata_best) aborts in tesseract.js's WebAssembly build (missing DotProductSSE), so it's not an option. */
const DATA: Record<string, { langPath?: string; gzip: boolean }> = {
  best_int: { gzip: true },
  fast: { langPath: "https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false },
};

const CLEANUP = {
  none: null,
  gray: { stretch: false, threshold: false },
  stretch: { stretch: true, threshold: false },
  threshold: { stretch: true, threshold: true },
} as const;

async function startWorker(data: string): Promise<Worker> {
  const variant = DATA[data];
  if (!variant) throw new Error(`unknown --data ${data}; one of ${Object.keys(DATA).join(", ")}`);
  // A cache directory per variant, since every variant names its files eng/heb.traineddata.
  return createWorker([...OCR.langs], OEM.LSTM_ONLY, { ...variant, cachePath: join(tmpdir(), "ocr-fixture", data) });
}

/** Variants of each photo, standing in for the photos Parents will take until more real ones are committed. */
const VARIANTS: Record<string, (img: ReturnType<typeof sharp>, width: number) => ReturnType<typeof sharp>> = {
  photo: (img) => img,
  tilted: (img) => img.rotate(3, { background: "#fff" }),
  dim: (img) => img.linear(0.6, 20),
  blurred: (img) => img.blur(1.5),
  "12mp": (img, width) => img.resize({ width: width * 2 }),
};

/** A variant of the photo, its long side scaled to `size` and cleaned up, as the app's canvas does it (src/lib/ocr.ts), as a PNG. */
async function prepare(image: string, variant: string, size: string, cleanup: keyof typeof CLEANUP): Promise<Buffer | string> {
  const vary = VARIANTS[variant];
  const steps = CLEANUP[cleanup];
  if (!vary) throw new Error(`unknown --variant ${variant}; one of ${Object.keys(VARIANTS).join(", ")}`);
  if (steps === undefined) throw new Error(`unknown --cleanup ${cleanup}; one of ${Object.keys(CLEANUP).join(", ")}`);
  if (variant === "photo" && size === "none" && cleanup === "none") return image;
  const { width } = await sharp(image).metadata();
  // Materialise the variant first, so the resize below applies to its pixels rather than replacing the variant's own resize.
  const varied = await vary(sharp(image), width!).png().toBuffer();
  const resized = size === "none" ? sharp(varied) : sharp(varied).resize({ width: Number(size), height: Number(size), fit: "inside" });
  const { data, info } = await resized.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
  const out = steps ? cleanImage(pixels, steps) : pixels;
  return sharp(Buffer.from(out.data), { raw: { width: out.width, height: out.height, channels: 4 } }).png().toBuffer();
}

async function read(worker: Worker, image: Buffer | string, psm: string): Promise<OcrWord[]> {
  await worker.setParameters({ tessedit_pageseg_mode: psm as never });
  const { data } = await worker.recognize(image, {}, { blocks: true });
  return wordsOf(data);
}

/** How many true rows come out ticked with the right English (ignoring case) and Hebrew, and which are missed. */
function score(words: OcrWord[], truth: [string, string][], bank: typeof vocabularyWords) {
  const rows = photoRows([words], bank).filter((r) => r.ticked);
  const found = (e: string, h: string) => rows.some((r) => r.english.toLowerCase() === e && r.hebrew === h);
  const missed = truth.filter(([e, h]) => !found(e, h)).map(([e]) => e);
  return { correct: truth.length - missed.length, missed, junk: rows.length - (truth.length - missed.length) };
}

const list = (value: string | undefined, fallback: string) => (value ?? fallback).split(",");

const [command, ...rest] = process.argv.slice(2);
if (command === "record") {
  const { values, positionals: [image] } = parseArgs({ args: rest, allowPositionals: true, options: { size: { type: "string" } } });
  if (!image) throw new Error("usage: ocr-fixture.ts record <image> [--size=none]");
  const worker = await startWorker("best_int");
  const words = await read(worker, await prepare(image, "photo", values.size ?? String(OCR.longSide), "none"), OCR.psm);
  await worker.terminate();
  process.stdout.write(JSON.stringify(words.map(({ text, confidence, bbox }) => ({ text, confidence: Math.round(confidence), bbox })), null, 1) + "\n");
} else if (command === "measure") {
  const { values } = parseArgs({ args: rest, options: { data: { type: "string" }, psm: { type: "string" }, cleanup: { type: "string" }, size: { type: "string" }, variant: { type: "string" } } });
  const photos = readdirSync("test-fixtures").filter((f) => f.endsWith(".jpg") && existsSync(join("test-fixtures", f.replace(/\.jpg$/, ".rows.json"))));
  console.log("| photo | variant | data | psm | cleanup | long side | rows correct (no Word Bank) | rows correct (with Word Bank) | junk ticked (with Word Bank) | seconds | missed (no Word Bank) | missed (with Word Bank) |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const data of list(values.data, "best_int")) {
    const worker = await startWorker(data);
    for (const photo of photos) {
      const truth: [string, string][] = JSON.parse(readFileSync(join("test-fixtures", photo.replace(/\.jpg$/, ".rows.json")), "utf8"));
      for (const variant of list(values.variant, "photo"))
      for (const size of list(values.size, String(OCR.longSide)))
        for (const cleanup of list(values.cleanup, "none") as (keyof typeof CLEANUP)[]) {
          const image = await prepare(join("test-fixtures", photo), variant, size, cleanup);
          for (const psm of list(values.psm, OCR.psm)) {
            const started = performance.now();
            const words = await read(worker, image, psm);
            const seconds = ((performance.now() - started) / 1000).toFixed(1);
            const raw = score(words, truth, []);
            const banked = score(words, truth, vocabularyWords);
            console.log(`| ${photo} | ${variant} | ${data} | ${psm} | ${cleanup} | ${size} | ${raw.correct}/${truth.length} | ${banked.correct}/${truth.length} | ${banked.junk} | ${seconds} | ${raw.missed.join(", ")} | ${banked.missed.join(", ")} |`);
          }
        }
    }
    await worker.terminate();
  }
} else {
  throw new Error("usage: ocr-fixture.ts record <image> | measure [--data=…] [--psm=…] [--cleanup=…] [--size=…] [--variant=…]");
}
