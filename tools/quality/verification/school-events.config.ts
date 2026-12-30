import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";

export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: "school-events.pw.ts",
  timeout: 180000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/school-events"),
  use: {
    ...browser.use,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    screenshot: "off",
    trace: "off",
  },
});
