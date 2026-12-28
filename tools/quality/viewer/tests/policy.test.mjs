import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
const m = {};
new Function(
  "module",
  buildSync({
    entryPoints: ["dashboard/src/policy.ts"],
    platform: "node",
    bundle: true,
    write: false,
  }).outputFiles[0].text,
)(m);
const { incompatible, toolVersions } = m.exports;
test("engine versions are scoped to the active metric and provider", () => {
  const a = {
    scope: "app",
    measurementPolicy: "ts",
    versions: {
      node: "22",
      service: { eslint: "9", "eslint-config-next": "16", vitest: "4", "@vitest/coverage-v8": "4" },
      analyzer: { knip: "5" },
    },
  };
  const b = structuredClone(a);
  b.versions.service.eslint = "10";
  assert.ok(incompatible(a, b, "lint", "v8"));
  assert.equal(incompatible(a, b, "unused", "v8"), "");
  assert.equal(incompatible(a, b, "coverage", "v8"), "");
  assert.ok(incompatible(a, b, "coverage", "istanbul"));
  assert.equal(
    toolVersions({ dependencies: { knip: { version: "5" } } })["dependencies.knip"],
    "5",
  );
  b.policy = { formulas: { unused: "2" } };
  assert.ok(incompatible(a, b, "unused", "v8"));
});
