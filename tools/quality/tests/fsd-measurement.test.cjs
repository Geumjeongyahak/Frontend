const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { collectFsd } = require("../analyzer/fsd-measurement.cjs");
const checker = require("../../../scripts/migration/check-fsd.cjs");
const { publicReport } = require("../scripts/history.cjs");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "quality-fsd-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "--quiet");
  for (const [file, source] of Object.entries({
    "src/entities/alpha/index.ts": "export { beta } from '@fsd/features/beta';",
    "src/features/beta/index.ts": "export const beta = 1;",
  })) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), source);
  }
  git("add", ".");
  git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "--quiet",
    "-m",
    "fixture",
  );
  const head = git("rev-parse", "HEAD");
  return { root, head, metadata: { commit: head, mode: "analysis" }, mode: "analysis" };
}

test("official and PR measurements retain the checked SHA and real rule counts", (t) => {
  const input = fixture(t);
  const loadChecker = () => checker;
  const official = collectFsd({ ...input, loadChecker });
  assert.deepEqual(official, {
    status: "measured",
    mode: "analysis",
    targetSha: input.head,
    total: 1,
    rules: { upward: 1 },
    reason: null,
  });
  const pr = collectFsd({
    ...input,
    mode: "verification",
    metadata: { ...input.metadata, mode: "verification" },
    loadChecker,
  });
  assert.equal(pr.mode, "verification");
  assert.equal(pr.total, 1);
});

test("mismatched, dirty, missing and failed evidence stays unmeasured", (t) => {
  const input = fixture(t);
  const loadChecker = () => checker;
  for (const changes of [
    { metadata: {} },
    { metadata: { ...input.metadata, commit: "a".repeat(40) } },
    { mode: "verification" },
    {
      loadChecker: () => {
        throw Error("missing");
      },
    },
    {
      loadChecker: () => ({
        checkout: () => new Map(),
        check: () => {
          throw Error("failed");
        },
      }),
    },
    { loadChecker: () => ({ checkout: () => new Map(), check: () => null }) },
  ]) {
    const result = collectFsd({ ...input, loadChecker, ...changes });
    assert.equal(result.status, "not_measured");
    assert.equal(result.total, null);
    assert.equal(result.rules, null);
    assert.ok(result.reason);
  }
  fs.writeFileSync(path.join(input.root, "dirty.ts"), "export {};");
  const dirty = collectFsd({ ...input, loadChecker });
  assert.equal(dirty.status, "not_measured");
  assert.equal(dirty.targetSha, null);
});

test("public conversion preserves optional FSD evidence and accepts older snapshots", () => {
  const commit = "a".repeat(40);
  const event = { commit, branch: "migration/fsd", run: "123" };
  const snapshot = {
    schemaVersion: "1.0.0",
    analysis: {
      mode: "analysis",
      commit,
      branch: event.branch,
      runId: event.run,
      browser: { passed: 1 },
      tools: { eslint: { status: "success" } },
    },
    scopes: [{ id: "root" }],
    files: [{ path: "app/page.tsx", source: "export {};" }],
  };
  assert.equal(JSON.parse(publicReport(snapshot, event)).analysis.fsd, undefined);
  snapshot.analysis.fsd = {
    status: "measured",
    mode: "analysis",
    targetSha: commit,
    total: 1,
    rules: { upward: 1 },
    reason: null,
  };
  assert.deepEqual(JSON.parse(publicReport(snapshot, event)).analysis.fsd, snapshot.analysis.fsd);
});
