/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { fileURLToPath } from "node:url";
import { configDefaults } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // The sync API runs in `npm run dev:api` (local Pages Functions + KV); Vite forwards /api to it.
  server: { proxy: { "/api": "http://127.0.0.1:8788" } },
  // Sticker pictures stay files, however small, so each loads only when shown rather than with the app.
  build: { assetsInlineLimit: (file) => (file.includes("/stickers/art/") ? false : undefined) },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test/setup.ts"],
    // Node 25+ has its own global localStorage, which hides jsdom's; turn it off in test workers.
    poolOptions: { forks: { execArgv: ["--no-experimental-webstorage"] } },
    // A family test takes about 1s alone but several times that when the machine is busy; the 5s default made them flaky.
    testTimeout: 30_000,
    // Agent worktrees live under .claude/worktrees; don't run their copies of the tests.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
});
