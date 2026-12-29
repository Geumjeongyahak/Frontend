import { randomUUID } from "node:crypto";
import path from "node:path";
import { defineConfig } from "@playwright/test";

process.env.INSPECTOR_RUN_ID ??= randomUUID();
if (!/^[a-f0-9-]{36}$/.test(process.env.INSPECTOR_RUN_ID))
  throw new Error("Invalid inspector run ID");

export default defineConfig({
  testDir: ".",
  testMatch: "inspector.pw.ts",
  workers: 1,
  retries: 0,
  timeout: 180000,
  outputDir: path.resolve(".quality-results/inspector", process.env.INSPECTOR_RUN_ID, "artifacts"),
  reporter: "list",
  use: {
    browserName: "chromium",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    trace: "off",
    screenshot: "off",
    launchOptions: {
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    },
  },
  webServer: {
    command: "node .next/standalone/server.js",
    cwd: process.cwd(),
    env: { HOSTNAME: "127.0.0.1", PORT: "3000" },
    url: "http://127.0.0.1:3000/admin/login",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
