import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";
export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: ["attendance.pw.ts", "journal-success.pw.ts"],
  timeout: 90000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/attendance"),
  use: {
    ...browser.use,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    screenshot: "off",
  },
});
