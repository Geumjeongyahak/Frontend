import { defineConfig } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testMatch: "**/*.pw.ts",
  workers: 1,
  retries: 0,
  timeout: 45000,
  use: { browserName: "chromium", trace: "retain-on-failure", screenshot: "only-on-failure" },
  reporter: [
    ["list"],
    ["json", { outputFile: path.resolve(".quality-results/browser/results.json") }],
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000",
    cwd: process.cwd(),
    url: "http://127.0.0.1:3000/admin/login",
    reuseExistingServer: false,
  },
});
