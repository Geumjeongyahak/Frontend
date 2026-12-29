import path from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "header.pw.ts",
  workers: 1,
  retries: 0,
  timeout: 45000,
  outputDir: path.resolve(".quality-results/header/artifacts"),
  reporter: [
    ["list"],
    ["json", { outputFile: path.resolve(".quality-results/header/playwright.json") }],
  ],
  use: {
    baseURL: "http://127.0.0.1:3003",
    browserName: "chromium",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    trace: "off",
    screenshot: "off",
    contextOptions: { reducedMotion: "reduce" },
    proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" },
    launchOptions: {
      args: ["--disable-background-networking", "--disable-component-update", "--disable-sync"],
    },
  },
  webServer: {
    command: "node tools/quality/verification/header-runtime.cjs serve",
    cwd: process.cwd(),
    url: "http://127.0.0.1:3003/auth/email-verification",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
