import type { OcrWord } from "./photoRows";

/** Reads each photo on the device with tesseract.js (English + Hebrew, sparse text). The engine and its language data load only here. */
export async function readPhotos(photos: File[]): Promise<OcrWord[][]> {
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker(["eng", "heb"]);
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const results: OcrWord[][] = [];
    for (const photo of photos) {
      const { data } = await worker.recognize(photo, {}, { blocks: true });
      results.push((data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))));
    }
    return results;
  } finally {
    await worker.terminate();
  }
}
