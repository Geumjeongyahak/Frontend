import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";

const compiled = buildSync({
  entryPoints: ["dashboard/src/useSource.tsx"],
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
});
const module = { exports: {} };
new Function("require", "module", "exports", compiled.outputFiles[0].text)(
  createRequire(import.meta.url),
  module,
  module.exports,
);
const { verifySource, sourceUrl } = module.exports;

test("published sources retain their commit and path when a repository is renamed", () => {
  const commit = "a".repeat(40);
  assert.equal(
    sourceUrl("New-Team/Frontend.next", commit, "src/a b.ts"),
    "https://raw.githubusercontent.com/New-Team/Frontend.next/" + commit + "/src/a%20b.ts",
  );
  for (const repo of [
    "../other",
    "owner/..",
    "owner/.",
    null,
    "owner/path/nested",
    "owner/a?ref=main",
    "https://host/owner/repository",
  ]) {
    assert.equal(sourceUrl(repo, commit, "src/a.ts"), null);
  }
  for (const path of ["folder/../file.ts", "./file.ts", "/file.ts", "a\\b.ts", "readme.md"])
    assert.equal(sourceUrl("Team/FE", commit, path), null);
  assert.equal(sourceUrl("Team/FE", "main", "file.ts"), null);
});
test("source verification accepts legacy line counts and verifies normalized content when available", async () => {
  const code = "const a = 1;\nconst b = 2;\n";
  const sha = createHash("sha256").update(code).digest("hex");
  assert.ok(await verifySource(code, 2, undefined));
  assert.ok(await verifySource(code.replaceAll("\n", "\r\n"), 2, sha));
  assert.equal(await verifySource(code.replace("b", "c"), 2, sha), false);
  assert.equal(await verifySource(code, 3, sha), false);
  assert.equal(await verifySource(code, 2, "bad"), false);
  assert.equal(await verifySource(code, 2, null), false);
});
