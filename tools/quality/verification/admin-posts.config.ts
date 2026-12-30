import path from "node:path";
import { defineConfig } from "@playwright/test";
import institution from "./institution.config";

export default defineConfig({
  ...institution,
  testMatch: "admin-posts.pw.ts",
  outputDir: path.resolve(".quality-results/admin-posts"),
});
