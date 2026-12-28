import { gunzipSync } from "node:zlib";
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
import { summarize, prepareHistory } from "../scripts/prepare-history.mjs";
import os from "node:os";
import path from "node:path";
const compiled = buildSync({
  entryPoints: ["dashboard/src/history-data.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const { readSummary } = await import(
  "data:text/javascript;base64," + Buffer.from(compiled.outputFiles[0].contents).toString("base64")
);
test("sidecars preserve every comparable status, value, scope membership and provider without evidence", () => {
  const source = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  source.analysis.mode = "analysis";
  const raw = summarize(source);
  const summary = readSummary(raw, source.analysis.branch, source.analysis.commit);
  assert.throws(() => readSummary(raw, "different", source.analysis.commit));
  assert.equal(raw.files, undefined);
  assert.equal(raw.coverageDetails, undefined);
  for (const scope of source.scopes) {
    if (!scope.historyKey) continue;
    const result = summary.lookup(scope.historyKey);
    assert.deepEqual(result.paths, scope.paths);
    assert.equal(result.kind, scope.kind);
    for (const [k, { value, status }] of Object.entries(scope.metrics))
      assert.deepEqual(result.metrics[k], { value, status });
    for (const [p, units] of Object.entries(scope.coverage || {}))
      for (const [k, { value, status }] of Object.entries(units))
        assert.deepEqual(result.coverage[p][k], { value, status });
  }
});
test("the staging script rejects sources and verification data, preserving original reports", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quality-stage-"));
  try {
    const index = path.join(dir, "index.json"),
      file = path.join(dir, entry.file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(index, JSON.stringify({ ...manifest, mode: "verification" }));
    assert.throws(() => prepareHistory(dir));
    fs.writeFileSync(index, JSON.stringify(manifest));
    const snapshot = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
    Object.assign(snapshot.analysis, report.analysis);
    fs.writeFileSync(file, JSON.stringify(snapshot));
    assert.throws(() => prepareHistory(dir));
    snapshot.files = snapshot.files.map(({ path, source }) => ({
      path,
      lines: source.split("\n").length - Number(source.endsWith("\n")),
    }));
    fs.writeFileSync(file, JSON.stringify(snapshot));
    prepareHistory(dir);
    const staged = JSON.parse(fs.readFileSync(index, "utf8"));
    checkManifest(staged, true);
    const summary = staged.branches[0].reports[0].summaryFile;
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(dir, summary), "utf8")),
      JSON.parse(JSON.stringify(summarize(snapshot))),
    );
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), snapshot);
    const page = path.join(dir, "site");
    const data = path.join(page, "data");
    fs.mkdirSync(path.dirname(path.join(data, entry.file)), { recursive: true });
    fs.writeFileSync(path.join(page, "index.html"), "");
    fs.copyFileSync(index, path.join(data, "index.json"));
    fs.copyFileSync(file, path.join(data, entry.file));
    prepareHistory(data, true);
    const unpack = (suffix) =>
      JSON.parse(gunzipSync(fs.readFileSync(path.join(data, entry.file) + suffix + ".gz")));
    const full = unpack("");
    for (const provider of ["v8", "istanbul"]) {
      const digest = JSON.parse(fs.readFileSync(path.join(data, "index.json"))).branches[0]
        .reports[0].coverageBlocks[provider];
      const units = JSON.parse(
        gunzipSync(
          fs.readFileSync(path.join(data, "units-" + provider + "-" + digest + ".json.gz")),
        ),
      );
      assert.equal(units.digest, digest);
      full.coverageDetails[provider] = units.details;
    }
    assert.deepEqual(full, snapshot);
    assert.ok(!fs.existsSync(path.join(data, entry.file)));
    assert.ok(fs.existsSync(file));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
