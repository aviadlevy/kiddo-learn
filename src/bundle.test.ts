import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** `import … from "x"` and `export … from "x"`, but not `import("x")`, which Vite splits into its own chunk. */
const STATIC_IMPORT = /^\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm;

/** The project file a specifier points at, or null for a package. */
function resolveModule(specifier: string, from: string): string | null {
  const base = specifier.startsWith("@/") ? join("src", specifier.slice(2)) : specifier.startsWith(".") ? resolve(dirname(from), specifier) : null;
  if (!base) return null;
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((ext) => base + ext).find((f) => existsSync(f) && statSync(f).isFile() && !f.endsWith(".css")) ?? null;
}

/** Every package that a module statically reachable from `entry` imports statically. */
function staticPackages(entry: string): Set<string> {
  const seen = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const [, from, bare] of readFileSync(file, "utf8").matchAll(STATIC_IMPORT)) {
      const specifier = from ?? bare;
      const local = resolveModule(specifier, file);
      if (local) visit(local);
      else if (!specifier.startsWith(".") && !specifier.startsWith("@/")) packages.add(specifier);
    }
  };
  visit(resolve(entry));
  return packages;
}

describe("the main bundle", () => {
  const packages = staticPackages("src/main.tsx");

  it("loads the OCR engine only on demand, when a Parent uses Photo", () => {
    // The walk reaches the app's packages, so an empty result below means something.
    expect(packages).toContain("react-dom/client");
    expect([...packages].filter((p) => p.startsWith("tesseract.js"))).toEqual([]);
  });
});
