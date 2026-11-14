import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Vitest runs from the project root; static files live in Vite's public dir, served from "/".
const publicFile = (href: string) => join("public", href);

const html = new DOMParser().parseFromString(
  readFileSync("index.html", "utf8"),
  "text/html",
);
const hrefOf = (selector: string) => html.querySelector(selector)?.getAttribute("href") ?? "";

describe("installable on the home screen", () => {
  const manifestHref = hrefOf('link[rel="manifest"]');
  const manifest = JSON.parse(readFileSync(publicFile(manifestHref), "utf8"));

  it("links a standalone manifest with the app's name and colours", () => {
    expect(manifest).toMatchObject({
      name: "Kiddo Learn",
      short_name: "Kiddo Learn",
      start_url: "/",
      display: "standalone",
      theme_color: "#894EEF",
      background_color: "#FFFBF0",
    });
    expect(html.title).toBe("Kiddo Learn");
    expect(html.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute("content")).toBe("Kiddo Learn");
    expect(html.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      manifest.theme_color,
    );
  });

  it("ships the 192, 512 and maskable icons Android needs", () => {
    const icons: { src: string; sizes: string; purpose?: string }[] = manifest.icons;
    expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
    for (const icon of icons) expect(existsSync(publicFile(icon.src)), icon.src).toBe(true);
  });

  it("ships an apple-touch-icon and opens full-screen on iOS", () => {
    expect(existsSync(publicFile(hrefOf('link[rel="apple-touch-icon"]')))).toBe(true);
    expect(
      html.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute("content"),
    ).toBe("yes");
  });
});
