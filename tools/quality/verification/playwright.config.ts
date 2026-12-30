import { defineConfig } from "@playwright/test";
import path from "node:path";

const run = process.env.PUBLIC_RUN_ID;
if (!run || !/^[a-f0-9]{40}-\d{13}-[a-f0-9]{8}$/.test(run)) {
  throw new Error("Use the public verification runner");
}
const output = path.resolve(".quality-results/verification-public", run);

export default defineConfig({
  testDir: ".",
  testMatch: "public.pw.ts",
  workers: 1,
  retries: 0,
  timeout: 180000,
  outputDir: path.join(output, "artifacts"),
  reporter: [["list"], ["json", { outputFile: path.join(output, "playwright.json") }]],
  use: {
    browserName: "chromium",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    deviceScaleFactor: 1,
    contextOptions: { reducedMotion: "reduce" },
    serviceWorkers: "block",
    trace: "off",
    screenshot: "off",
    proxy: { server: "http://127.0.0.1:18082" },
    launchOptions: { args: ["--proxy-bypass-list=<-loopback>"] },
  },
  webServer: {
    command: "node tools/quality/verification/runtime.cjs serve",
    cwd: process.cwd(),
    url: "http://127.0.0.1:3001/admin/login",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
