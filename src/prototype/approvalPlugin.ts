/** PROTOTYPE (#101), throwaway: dev-server endpoint that saves the sticker approval page's choices to a file in the repo. */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const FILE = fileURLToPath(new URL("./sticker-approval.json", import.meta.url));
const MAX_BYTES = 64 * 1024;

export const stickerApprovalPlugin = (): Plugin => ({
  name: "prototype-sticker-approval",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/__prototype/sticker-approval", async (req, res) => {
      if (req.method === "GET") {
        const body = await readFile(FILE, "utf8").catch(() => "{}");
        res.setHeader("content-type", "application/json");
        return res.end(body);
      }
      if (req.method !== "PUT") return (res.statusCode = 405), res.end();
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > MAX_BYTES) return (res.statusCode = 413), res.end();
      }
      try {
        const data = JSON.parse(raw);
        // Only { frame, decisions: { [stickerId]: "yes" | "no" } } goes to disk.
        const decisions = Object.fromEntries(Object.entries(data.decisions ?? {}).filter(([k, v]) => typeof k === "string" && (v === "yes" || v === "no")));
        await writeFile(FILE, JSON.stringify({ frame: String(data.frame ?? ""), decisions }, null, 2) + "\n");
        res.statusCode = 204;
      } catch {
        res.statusCode = 400;
      }
      res.end();
    });
  },
});
