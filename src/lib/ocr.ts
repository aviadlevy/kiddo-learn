import type { Page } from "tesseract.js";
import type { OcrWord } from "./photoRows";

/** Engine settings, shared with scripts/ocr-fixture.ts so the measurement reads photos the way the app does. */
export const OCR = {
  langs: ["eng", "heb"],
  psm: "11", // PSM.SPARSE_TEXT
  // The photo's long side is scaled to this before reading: worksheet text then lands near the size the engine reads best (see the measurement in #13).
  longSide: 800,
} as const;

/** Every recognised word of a page. */
export const wordsOf = (page: Page): OcrWord[] =>
  (page.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)));

/** The photo drawn on a canvas with its long side at OCR.longSide, upright per its EXIF orientation. */
async function scaled(photo: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(photo, { imageOrientation: "from-image" });
  const scale = OCR.longSide / Math.max(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw the photo to read it");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Reads each photo on the device with tesseract.js (English + Hebrew, sparse text). The engine and its language data load only here. */
export async function readPhotos(photos: File[]): Promise<OcrWord[][]> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker([...OCR.langs]);
  try {
    await worker.setParameters({ tessedit_pageseg_mode: OCR.psm as never });
    const results: OcrWord[][] = [];
    for (const photo of photos) {
      const { data } = await worker.recognize(await scaled(photo), {}, { blocks: true });
      results.push(wordsOf(data));
    }
    return results;
  } finally {
    await worker.terminate();
  }
}
