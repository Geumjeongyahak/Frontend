import { defineConfig } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testMatch: "**/*.pw.ts",
  workers: 1,
  retries: 0,
  captureGitInfo: { commit: false, diff: false },
  updateSnapshots: "none",
  snapshotPathTemplate: path.resolve(".quality-results/baseline/{arg}{ext}"),
  metadata: {
    baseline: process.env.BASELINE_SHA ?? "capture-only",
    visualEvidence: 1,
    frontendCommit: process.env.QUALITY_FE_COMMIT,
    backendCommit: process.env.QUALITY_BE_COMMIT,
  },
  timeout: 45000,
  use: { browserName: "chromium", trace: "off", screenshot: "only-on-failure" },
  reporter: [
    ["list"],
    ["json", { outputFile: path.resolve(".quality-results/browser/results.json") }],
  ],
  webServer: {
    command: "node .next/standalone/server.js",
    env: { HOSTNAME: "127.0.0.1", PORT: "3000" },
    cwd: process.cwd(),
    url: "http://127.0.0.1:3000/admin/login",
    reuseExistingServer: false,
  },
});
