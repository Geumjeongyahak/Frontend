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
  const sha = JSON.parse(result).files[0].sha256;
  assert.match(sha, /^[a-f0-9]{64}$/);
  report.files[0].source = "secret\r\n";
  assert.equal(JSON.parse(publicReport(report, event)).files[0].sha256, sha);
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
  assert(record(dir, { ...branch, deleted: true }));
  assert(!record(dir, { ...branch, deleted: true }));
  const data = JSON.parse(fs.readFileSync(path.join(dir, "index.json")));
  assert.equal(data.branches[1].status, "merged");
  assert.equal(data.branches[1].deletedAt, branch.date);
  assert.equal(data.baseline, event.commit);
  assert.equal(data.branches[0].reports.length, 2);
  assert(fs.existsSync(path.join(dir, data.branches[1].reports[0].file)));
});

const { changeCounts, refresh, reconcile, recover } = require("../scripts/history-sync.cjs");
const { order } = require("../scripts/history-order.cjs");
const date = (d) => "2026-01-0" + d + "T00:00:00Z";
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "history-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const screen of ["login", "classroom"])
    fs.writeFileSync(path.join(dir, screen + ".png"), Buffer.from("89504e470d0a1a0a", "hex"));
  record(dir, event, sample(event), dir);
  return {
    put: (e) => record(dir, e, sample(e), dir),
    read: () => JSON.parse(fs.readFileSync(path.join(dir, "index.json"))),
  };
}
test("out of order events, deletion before any measurement and reused names", (t) => {
  const branch = "migration/session";
  const events = [
    { branch, created: true, date: date(2) },
    { ...event, commit: "b".repeat(40), branch, date: date(3), pr: 2 },
    { ...event, commit: "c".repeat(40), head: branch, closed: true, date: date(4), pr: 3 },
    { branch, deleted: true, date: date(5) },
    { branch, created: true, date: date(6) },
    { ...event, commit: "d".repeat(40), branch, date: date(7), pr: 4 },
  ];
  const one = setup(t),
    two = setup(t);
  events.forEach(one.put);
  [...events].reverse().forEach(two.put);
  assert.deepEqual(one.read(), two.read());
  const [, first, second] = one.read().branches;
  assert.equal(first.status, "merged");
  assert.equal(first.deletedAt, date(5));
  assert.equal(second.status, "active");
  assert.notEqual(first.id, second.id);
  assert.equal(first.reports.length, 1);
  assert.equal(second.reports.length, 1);
  const third = setup(t);
  third.put(events[3]);
  assert.equal(third.read().branches.length, 1);
  third.put(events[1]);
  assert.equal(third.read().branches[1].status, "deleted");
});
test("failed measurement creates a gap, never an official point; valid retry resolves it", (t) => {
  const { put, read } = setup(t);
  const missing = { ...event, date: date(2), pr: 2, commit: "c".repeat(40) };
  put({ ...missing, failed: true });
  assert.equal(read().gaps[0].status, "failed");
  assert.equal(read().branches[0].reports.length, 1);
  put({ ...event, date: date(3), pr: 3, commit: "e".repeat(40) });
  assert(read().branches[0].reports.at(-1).gapBefore);
  put(missing);
  assert.equal(read().gaps.length, 0);
  assert.equal(read().branches[0].reports.at(-1).gapBefore, undefined);
  assert.equal(read().branches[0].reports.length, 3);
  assert.equal(read().baseline, event.commit);
});
test("same second merges are ordered by ancestry, unresolved ties stay explicit", () => {
  const rows = [
    { commit: "a", pr: 2, date: date(1) },
    { commit: "b", pr: 1, date: date(1) },
  ];
  order(rows);
  assert(rows.every((r) => r.orderUncertain));
  rows.find((r) => r.commit === "b").parent = "a";
  order(rows);
  assert.deepEqual(
    rows.map((r) => r.commit),
    ["a", "b"],
  );
  assert(!rows.some((r) => r.orderUncertain));
});
test("latest metadata only, title restoration and missing fields don't forge a timestamp", () => {
  const row = { ...event };
  const repo = "org/repo";
  const pr = {
    number: 1,
    merged: true,
    title: "new title",
    mergeCommit: { oid: event.commit },
    changedFiles: 6,
    labels: { nodes: [{ name: "quality" }], pageInfo: { hasNextPage: false } },
    milestone: { title: "v2" },
    closingIssuesReferences: {
      nodes: [
        { number: 10, repository: { nameWithOwner: repo } },
        { number: 5, repository: { nameWithOwner: "other/repo" } },
      ],
      pageInfo: { hasNextPage: false },
    },
    timelineItems: { nodes: [{ createdAt: date(2), currentTitle: "new title" }] },
  };
  assert(refresh(row, pr, repo, date(3)));
  assert.equal(row.originalTitle, event.title);
  assert.equal(row.titleUpdatedAt, date(2));
  assert.deepEqual(row.labels, ["quality"]);
  assert.deepEqual(row.issues, [10]);
  assert.equal(row.milestone, "v2");
  const before = JSON.stringify(row);
  assert(
    !refresh(
      row,
      {
        ...pr,
        title: "stale",
        timelineItems: { nodes: [{ createdAt: date(1), currentTitle: "stale" }] },
      },
      repo,
      date(4),
    ),
  );
  assert.equal(before, JSON.stringify(row));
  assert(!refresh(row, pr, repo, date(4)));
  assert.equal(before, JSON.stringify(row));
  assert.throws(() => refresh(row, { ...pr, mergeCommit: { oid: "z" } }, repo, date(5)));
  assert.equal(before, JSON.stringify(row));
  assert(refresh(row, { ...pr, title: event.title }, repo, date(6)));
  assert.equal(row.titleUpdatedAt, undefined);
  assert.equal(row.title, event.title);
});
test("rename counts once and considers both sides of the measurement boundary", () => {
  const diff = [
    "R100",
    "app/in.ts",
    "docs/out.ts",
    "M",
    "tools/quality/viewer/dashboard/src/model.ts",
    "D",
    "styles/a.ts",
    "A",
    "lib/b.ts",
    "",
  ].join("\0");
  assert.deepEqual(changeCounts(diff), {
    added: 1,
    modified: 1,
    deleted: 1,
    renamed: 1,
    total: 4,
    measured: 3,
  });
});
test("reconciliation never promotes an unmeasured or in-progress merge", (t) => {
  const data = setup(t).read();
  const missing = { ...event, pr: 2, commit: "c".repeat(40) };
  reconcile(data, [event, missing, missing], () => ({ status: "pending", runId: "12" }));
  assert.equal(data.gaps.length, 1);
  assert.equal(data.gaps[0].pr, 2);
  assert.equal(data.branches[0].reports.length, 1);
  assert.equal(recover(null, null, data.gaps[0]), false);
  assert.equal(
    recover(null, null, { ...data.gaps[0], status: "missing", branch: "migration/demo" }),
    false,
  );
  assert.equal(recover(null, null, { ...data.gaps[0], status: "failed", runId: undefined }), false);
});
