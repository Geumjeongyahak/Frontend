const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { record, publicReport } = require("../scripts/history.cjs");
const event = {
  branch: "dev",
  head: "chore/quality-infrastructure",
  date: "2026-01-01T00:00:00Z",
  commit: "a".repeat(40),
  run: "123",
  pr: 1,
  title: "Setup",
};
const sample = (e) => ({
  schemaVersion: "1.0.0",
  analysis: {
    mode: "analysis",
    branch: e.branch,
    commit: e.commit,
    runId: e.run,
    browser: { passed: 2 },
    tools: { eslint: { status: "success" } },
  },
  scopes: [{ id: "root" }],
  files: [{ path: "app/page.tsx", source: "secret\n" }],
  issues: [{ message: "first\nsecret", expression: "secret" }],
});
test("reject mismatches and redact source and embedded diagnostic text", () => {
  const report = sample(event);
  const result = publicReport(report, event);
  assert(!result.includes("secret"));
  assert.equal(JSON.parse(result).files[0].lines, 1);
  assert.throws(() => publicReport(report, { ...event, run: "other" }));
  report.analysis.mode = "verification";
  assert.throws(() => publicReport(report, event));
});
test("create once, preserve branch data after merge and deletion", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quality-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const screen of ["login", "classroom"])
    fs.writeFileSync(path.join(dir, screen + ".png"), Buffer.from("89504e470d0a1a0a", "hex"));
  const branch = { ...event, branch: "migration/a/b", commit: "b".repeat(40) };
  assert.throws(() => record(dir, branch, sample(branch), dir));
  assert(record(dir, event, sample(event), dir));
  assert(!record(dir, event, sample(event), dir));
  assert(record(dir, branch, sample(branch), dir));
  const merged = { ...event, head: branch.branch, closed: true, commit: "c".repeat(40) };
  record(dir, merged, sample(merged), dir);
  assert(!record(dir, { ...branch, deleted: true }));
  const data = JSON.parse(fs.readFileSync(path.join(dir, "index.json")));
  assert.equal(data.branches[1].status, "merged");
  assert.equal(data.baseline, event.commit);
  assert.equal(data.branches[0].reports.length, 2);
  assert(fs.existsSync(path.join(dir, data.branches[1].reports[0].file)));
});
