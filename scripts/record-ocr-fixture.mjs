// Records tesseract.js output for a worksheet photo as a test fixture.
// Usage: node scripts/record-ocr-fixture.mjs test-fixtures/worksheet-classroom-objects.jpg > test-fixtures/worksheet-classroom-objects.ocr.json
import { createWorker, PSM } from "tesseract.js";

const [image] = process.argv.slice(2);
if (!image) throw new Error("usage: record-ocr-fixture.mjs <image>");

const worker = await createWorker(["eng", "heb"], 1, { cachePath: process.env.TMPDIR });
await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
const { data } = await worker.recognize(image, {}, { blocks: true });
await worker.terminate();

const words = data.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
  .map(({ text, confidence, bbox }) => ({ text, confidence: Math.round(confidence), bbox }));
process.stdout.write(JSON.stringify(words, null, 1) + "\n");
