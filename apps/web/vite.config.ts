import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * The API sends no CORS headers, so the browser must reach it same-origin. Dev and
 * preview servers forward API traffic to the API on APP_PORT (default 3001, the
 * same variable `apps/api/src/config.ts` reads). Set APP_PORT in the shell that
 * starts vite to match a non-default API port; no config edit is needed.
 * APP_PORT=0 (ephemeral) cannot be a proxy target and is rejected here.
 */
export function resolveApiOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.APP_PORT?.trim();
  if (raw === undefined || raw === "") {
    return "http://127.0.0.1:3001";
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `APP_PORT must be an integer between 1 and 65535 for the vite dev/preview proxy, got "${raw}"`,
    );
  }
  return `http://127.0.0.1:${port}`;
}

const API_ORIGIN = resolveApiOrigin();
const apiProxy = { "/api": API_ORIGIN, "/health": API_ORIGIN };

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  test: {
    environment: "jsdom",
    globals: false,
    setupFiles: ["src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "**/viteProxy.test.ts"],
  },
});
