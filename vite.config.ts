/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  // The sync API runs in `npm run dev:api` (local Pages Functions + KV); Vite forwards /api to it.
  server: { proxy: { "/api": "http://127.0.0.1:8788" } },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
  },
});
