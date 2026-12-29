import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { readMigrationData } from "./scripts/migration-data.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
function buildCommit(): string | null {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}
export default defineConfig(({ command }) => ({
  root: "dashboard",
  base: "./",
  // Keep Next.js PostCSS plugins outside the standalone dashboard build.
  css: { postcss: { plugins: [] } },
  // Only the local development server serves the validation fixture and demo history.
  publicDir: command === "serve" ? "public" : false,
  build: { outDir: "../dist", emptyOutDir: true },
  plugins: [
    {
      name: "migration-verification",
      resolveId(id) {
        return id === "virtual:migration-data" ? "\0virtual:migration-data" : null;
      },
      load(id) {
        if (id !== "\0virtual:migration-data") return null;
        return "export default " + JSON.stringify(readMigrationData(root, buildCommit()));
      },
    },
  ],
}));
