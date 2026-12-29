import path from "node:path";
import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";

process.env.SCHEDULE_PERF_RUN_ID ??= randomUUID();
if (!/^[a-f0-9-]{36}$/.test(process.env.SCHEDULE_PERF_RUN_ID)) {
  throw new Error("Invalid schedule performance run ID");
}
const output = path.resolve(".quality-results/schedule-perf", process.env.SCHEDULE_PERF_RUN_ID);

// Explicit local entry point. The existing isolated browser stack must already be running.
export default defineConfig({
  testDir: ".",
  testMatch: "schedule-perf.pw.ts",
  workers: 1,
  retries: 0,
  timeout: 180000,
  outputDir: path.join(output, "artifacts"),
  reporter: [["list"], ["json", { outputFile: path.join(output, "playwright.json") }]],
  use: {
    browserName: "chromium",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    trace: "off",
    screenshot: "off",
    launchOptions: {
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    },
  },
  webServer: {
    command: "node .next/standalone/server.js",
    cwd: process.cwd(),
    env: { HOSTNAME: "127.0.0.1", PORT: "3000" },
    url: "http://127.0.0.1:3000/admin/login",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
