import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";
export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: "lesson-requests.pw.ts",
  timeout: 90000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/lesson-requests"),
  use: {
    ...browser.use,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    screenshot: "off",
  },
});
