import { defineConfig } from "@playwright/test";
import publicConfig from "./playwright.config";

export default defineConfig({
  ...publicConfig,
  testMatch: "auth-flows.pw.ts",
});
