import { defineConfig } from "vite";
export default defineConfig(({ command }) => ({
  root: "dashboard",
  base: "./",
  // Keep Next.js PostCSS plugins outside the standalone dashboard build.
  css: { postcss: { plugins: [] } },
  // Only the local development server serves the validation fixture and demo history.
  publicDir: command === "serve" ? "public" : false,
  build: { outDir: "../dist", emptyOutDir: true },
}));
