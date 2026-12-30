import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";

export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: "school-directory.pw.ts",
  timeout: 90000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/school-directory"),
  use: {
    ...browser.use,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    screenshot: "off",
  },
});
