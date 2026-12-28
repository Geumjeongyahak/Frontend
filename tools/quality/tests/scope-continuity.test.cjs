const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { buildContinuity, stageContinuity } = require("../scripts/scope-continuity.cjs");

// No remote, production tree, configured hooks, or application services.
function fixture(t) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "viewer-moves-"));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync(
      "git",
      [
        "-c",
        "core.autocrlf=false",
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "-c",
        "core.hooksPath=.isolated-hooks",
        ...args,
      ],
      { cwd: repo, encoding: "utf8", windowsHide: true },
    ).trim();
  git("init", "-q");
  let last = [];
  function commit(files) {
    for (const p of last) fs.unlinkSync(path.join(repo, p));
    last = Object.keys(files);
    const scopes = [];
    for (const [file, contents] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
      fs.writeFileSync(path.join(repo, file), contents);
      scopes.push({ kind: "file", path: file, historyKey: "file:" + file });
      contents.split("\n").forEach((row, i) => {
        const match = /^(class|function) (\w+)/.exec(row);
        if (!match) return;
        const kind = match[1] === "class" ? "class" : "fn",
          name = match[2];
        scopes.push({
          kind,
          name,
          historyKey: kind + ":" + file + ":" + name,
          location: {
            path: file,
            startLine: i + 1,
            endLine: i + 1,
            startColumn: 1,
            endColumn: row.length + 1,
          },
        });
      });
    }
    git("add", "-A");
    git("commit", "-qm", "fixture");
    return {
      analysis: { commit: git("rev-parse", "HEAD"), branch: "dev", mode: "analysis" },
      scopes,
    };
  }
  return { repo, commit };
}

const a = "function alpha(){return 42;}\n",
  b = "function beta(){return 90;}\n";
test("an exact unique blob preserves file and named symbols without exposing source", (t) => {
  const { repo, commit } = fixture(t);
  const contents = "class Student {}\n" + a;
  const first = commit({ "old name.ts": contents });
  const second = commit({ "한글/fresh.ts": contents });
  first.scopes.push({
    kind: "fn",
    historyKey: null,
    name: "(anonymous)",
    location: { path: "old name.ts" },
  });
  const movement = buildContinuity(first, second, repo);
  assert.equal(movement.previousCommit, first.analysis.commit);
  assert.deepEqual(
    movement.links.map((x) => x.kind),
    ["file", "class", "fn"],
  );
  assert.equal(movement.links.at(-1).to, "fn:한글/fresh.ts:alpha");
  assert.equal(movement.candidates.length, 0);
  assert(!JSON.stringify(movement).includes("return 42"));
  assert.equal(buildContinuity(second, first, repo).reason, "history-unavailable");
  const staging = path.join(repo, "stage");
  fs.mkdirSync(staging);
  const reports = [first, second].map(({ analysis, scopes }, i) => {
    const file = i + ".json";
    fs.writeFileSync(path.join(staging, file), JSON.stringify({ analysis, scopes }));
    return { file, date: "2026-11-0" + (i + 1), commit: analysis.commit };
  });
  const manifest = { schemaVersion: 1, mode: "analysis", branches: [{ name: "dev", reports }] };
  const index = path.join(staging, "index.json");
  fs.writeFileSync(index, JSON.stringify(manifest));
  stageContinuity(staging, repo);
  const once = fs.readFileSync(index, "utf8");
  assert.deepEqual(JSON.parse(once).branches[0].reports[1].continuity, movement);
  stageContinuity(staging, repo);
  assert.equal(fs.readFileSync(index, "utf8"), once);
  manifest.branches[0].reports[0].file = "../bad.json";
  fs.writeFileSync(index, JSON.stringify(manifest));
  assert.throws(() => stageContinuity(staging, repo), /Invalid report path/);
});
test("copies, ambiguous duplicates, deletion and recreation cannot create automatic links", (t) => {
  const { repo, commit } = fixture(t);
  const first = commit({ "base.ts": a });
  const copied = commit({ "base.ts": a, "copy.ts": a });
  assert.deepEqual(buildContinuity(first, copied, repo).links, []);
  const moved = commit({ "renamed.ts": a, "another.ts": a });
  const ambiguous = buildContinuity(copied, moved, repo);
  assert.deepEqual(ambiguous.links, []);
  assert.ok(ambiguous.candidates.some((x) => x.reason === "ambiguous-blob"));
  const deleted = commit({ "other.ts": b });
  const recreated = commit({ "base.ts": a });
  assert.deepEqual(buildContinuity(moved, deleted, repo).links, []);
  assert.deepEqual(buildContinuity(deleted, recreated, repo).links, []);
});
test("splits, joins, edits and renamed symbols are review candidates only", (t) => {
  const { repo, commit } = fixture(t);
  const merged = commit({ "both.ts": a + b });
  const split = commit({ "alpha.ts": a, "beta.ts": b });
  const joined = commit({ "together.ts": b + a });
  const renamed = commit({ "together.ts": b + a.replace("alpha", "delta") });
  const edited = commit({ "new.ts": b + a.replace("alpha", "delta") + "// moved\n" });
  for (const [before, after, n] of [
    [merged, split, 2],
    [split, joined, 2],
    [joined, renamed, 1],
    [renamed, edited, 2],
  ]) {
    const result = buildContinuity(before, after, repo);
    assert.deepEqual(result.links, []);
    assert.equal(result.candidates.filter((x) => x.kind === "fn").length, n);
  }
  const missing = { ...edited, analysis: { ...edited.analysis, commit: "f".repeat(40) } };
  assert.equal(buildContinuity(renamed, missing, repo).reason, "history-unavailable");
});
