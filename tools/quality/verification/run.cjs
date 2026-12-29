/* eslint-disable @typescript-eslint/no-require-imports */
const { spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { revision } = require("./runtime.cjs");

const run = revision() + "-" + Date.now() + "-" + randomBytes(4).toString("hex");
const result = spawnSync(
  process.execPath,
  [
    require.resolve("@playwright/test/cli"),
    "test",
    "--config=tools/quality/verification/playwright.config.ts",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit", env: { ...process.env, PUBLIC_RUN_ID: run } },
);
process.exit(result.status ?? 1);
