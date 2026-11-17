/** A code as typed: drop spaces and dashes, lowercase, and read the look-alike letters as their digits. */
export const normalizeCode = (code: string) =>
  code.toLowerCase().replace(/[^0-9a-z]/g, "").replace(/o/g, "0").replace(/[il]/g, "1");

/** A code as shown and shared: normalized, in groups of 4, e.g. "ab12-cd34-...". */
export const canonicalCode = (code: string) => normalizeCode(code).match(/.{1,4}/g)?.join("-") ?? "";
