import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";

export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: "mobile-home-settings.pw.ts",
  timeout: 120000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/mobile-home-settings"),
  use: {
    ...browser.use,
    viewport: { width: 390, height: 844 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "allow",
    screenshot: "off",
  },
});
