import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";

export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: "home-access.pw.ts",
  timeout: 180000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/home-access"),
  use: {
    ...browser.use,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    screenshot: "off",
    trace: "off",
    video: "off",
  },
});
