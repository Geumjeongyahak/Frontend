import { defineConfig } from "@playwright/test";
import publicConfig from "./playwright.config";

export default defineConfig({
  ...publicConfig,
  testMatch: "session-retry.pw.ts",
});
