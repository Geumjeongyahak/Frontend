import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: "controls.pw.ts",
  workers: 1,
  retries: 0,
  outputDir: "../../../.quality-results/visual-controls",
  webServer: {
    command: "node .next/standalone/server.js",
    cwd: process.cwd(),
    env: { HOSTNAME: "127.0.0.1", PORT: "3000" },
    url: "http://127.0.0.1:3000/login",
    reuseExistingServer: false,
  },
});
