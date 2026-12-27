import { defineConfig, mergeConfig } from "vitest/config";
import baseConfig from "../../vitest.config";
import policy from "./config/scope.json";

const provider = process.env.QUALITY_COVERAGE_PROVIDER ?? "v8";
if (provider !== "v8" && provider !== "istanbul") {
  throw new Error(`Unknown coverage provider: ${provider}`);
}

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      coverage: {
        enabled: true,
        provider,
        include: [
          ...policy.includeRoots.map((root) => `${root}/**/*.{ts,tsx}`),
          ...policy.rootFiles,
        ],
        exclude: [
          ...policy.excludeDirectories.map((dir) => `**/${dir}/**`),
          "**/*.{test,spec,stories}.{ts,tsx}",
          "**/*.d.ts",
        ],
        reporter: ["json", "json-summary", "lcov"],
        reportsDirectory: `.quality-results/coverage-${provider}`,
        reportOnFailure: true,
      },
    },
  }),
);
