import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";
export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: ["schedule-pilot.pw.ts", "staff-sidebar.pw.ts"],
  timeout: 90000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/schedule-pilot"),
  use: {
    ...browser.use,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    screenshot: "off",
  },
});
