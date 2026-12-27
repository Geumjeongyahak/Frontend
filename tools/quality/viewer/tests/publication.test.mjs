import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";

const { outputFiles } = buildSync({
  entryPoints: ["dashboard/src/publication.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const { checkManifest, checkReport } = await import(
  "data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64")
);

const commit = "a".repeat(40);
const entry = {
  id: commit,
  pr: null,
  title: "test",
  commit,
  date: "2026-01-01T00:00:00Z",
  file: "branches/abcd/reports/" + commit + ".json",
};
const branch = { name: "dev", status: "active", reports: [entry] };
const manifest = { schemaVersion: 1, mode: "analysis", branches: [branch] };
const report = {
  analysis: { mode: "analysis", branch: "dev", commit },
  files: [{ path: "empty.ts", lines: 0 }],
};

test("production rejects verification manifests and repeated or unsafe reports", () => {
  const fixture = JSON.parse(fs.readFileSync("dashboard/public/data/index.json", "utf8"));
  checkManifest(fixture, false);
  assert.throws(() => checkManifest(fixture, true));
  checkManifest(manifest, true);
  for (const reports of [
    [entry, entry],
    [entry, { ...entry, id: "other" }],
    [{ ...entry, file: "../secret.json" }],
    [{ ...entry, file: "https://example.com/report.json" }],
    [{ ...entry, demoTemplate: true }],
  ])
    assert.throws(() => checkManifest({ ...manifest, branches: [{ ...branch, reports }] }, true));
});

test("a public report must match its index and exclude source code", () => {
  checkReport(manifest, branch, entry, report);
  for (const change of [
    { mode: "verification" },
    { branch: "other" },
    { demo: true },
    { commit: "b".repeat(40) },
  ])
    assert.throws(() =>
      checkReport(manifest, branch, entry, {
        ...report,
        analysis: { ...report.analysis, ...change },
      }),
    );
  for (const file of [{ lines: 1, source: "sensitive" }, { lines: -1 }, { lines: null }, {}])
    assert.throws(() => checkReport(manifest, branch, entry, { ...report, files: [file] }));
});
