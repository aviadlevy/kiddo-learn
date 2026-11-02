// Image cleanup measured for #13 (grayscale, contrast stretch, Otsu threshold). It did not help, so the app does not use it; kept so the measurement can be rerun.

/** RGBA pixels, shaped like a canvas ImageData. */
export interface Pixels { data: Uint8ClampedArray; width: number; height: number }

/** Which cleanup steps run after grayscale. */
export interface Cleanup { stretch: boolean; threshold: boolean }

const luma = (d: Uint8ClampedArray) => {
  const gray = new Uint8ClampedArray(d.length / 4);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return gray;
};

const histogram = (gray: Uint8ClampedArray) => {
  const h = new Array<number>(256).fill(0);
  for (const v of gray) h[v]++;
  return h;
};

/** The gray level below which `share` of the pixels fall. */
function percentile(h: number[], total: number, share: number): number {
  let seen = 0;
  for (let v = 0; v < 256; v++) if ((seen += h[v]) >= total * share) return v;
  return 255;
}

/** Otsu's threshold: the gray level that best splits the histogram into ink and paper. */
function otsu(h: number[], total: number): number {
  const sum = h.reduce((s, n, v) => s + n * v, 0);
  let [best, at, sumBack, back] = [0, 127, 0, 0];
  for (let t = 0; t < 256; t++) {
    back += h[t];
    if (back === 0 || back === total) continue;
    sumBack += t * h[t];
    const fore = total - back;
    const between = back * fore * (sumBack / back - (sum - sumBack) / fore) ** 2;
    if (between > best) [best, at] = [between, t];
  }
  return at;
}

/** Grayscale, then optionally stretch contrast (1st–99th percentile to full range) and binarise with Otsu's threshold. */
export function cleanImage({ data, width, height }: Pixels, { stretch, threshold }: Cleanup): Pixels {
  let gray = luma(data);
  if (stretch) {
    const h = histogram(gray);
    const [lo, hi] = [percentile(h, gray.length, 0.01), percentile(h, gray.length, 0.99)];
    if (hi > lo) gray = gray.map((v) => ((v - lo) * 255) / (hi - lo));
  }
  if (threshold) {
    const t = otsu(histogram(gray), gray.length);
    gray = gray.map((v) => (v > t ? 255 : 0));
  }
  const out = new Uint8ClampedArray(data.length);
  gray.forEach((v, i) => out.set([v, v, v, 255], i * 4));
  return { data: out, width, height };
}
