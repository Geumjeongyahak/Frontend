import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 25000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4178",
    headless: true,
    viewport: { width: 1450, height: 900 },
    channel: process.env.PLAYWRIGHT_CHROME === "1" ? "chrome" : undefined,
    // This dashboard test suite is entirely local. External requests must fail closed,
    // including browser background requests, rather than reaching third-party endpoints.
    launchOptions: {
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--disable-crash-reporter",
        "--disable-extensions",
        "--no-first-run",
        "--metrics-recording-only",
        "--proxy-server=http://127.0.0.1:9",
        "--proxy-bypass-list=127.0.0.1;localhost;[::1]",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
      ],
    },
  },
  webServer: {
    command: "npm run dev -- --strictPort",
    url: "http://127.0.0.1:4178",
    reuseExistingServer: !process.env.CI,
    timeout: 25000,
  },
});
