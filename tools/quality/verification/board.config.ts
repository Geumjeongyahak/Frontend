import path from "node:path";
import { defineConfig } from "@playwright/test";
import browser from "../browser/playwright.config";

export default defineConfig({
  ...browser,
  testDir: ".",
  testMatch: "board.pw.ts",
  timeout: 180000,
  reporter: [["list"]],
  outputDir: path.resolve(".quality-results/board"),
  use: { ...browser.use, screenshot: "off", trace: "off", video: "off" },
});
