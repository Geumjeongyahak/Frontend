const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");

function publicReport(snapshot, event) {
  const { analysis: a } = snapshot;
  assert.equal(snapshot.schemaVersion, "1.0.0");
  assert.equal(a.mode, "analysis");
  assert(!a.demo && a.browser?.passed > 0);
  assert.equal(a.branch, event.branch);
  assert.equal(a.commit, event.commit);
  assert.equal(a.runId, event.run);
  assert.match(a.commit, /^[0-9a-f]{40}$/);
  assert(
    a.tools &&
      Object.values(a.tools).length &&
      Object.values(a.tools).every((t) => t.status === "success"),
  );
  assert(snapshot.files.length && snapshot.scopes.some((s) => s.id === "root"));
  const files = snapshot.files.map(({ path, source }) => ({
    path,
    lines: source ? source.split(/\r?\n/).length - Number(source.endsWith("\n")) : 0,
  }));
  const hidden = new Set([
    "source",
    "sourceCode",
    "snippet",
    "expression",
    "fix",
    "suggestions",
    "sourcesContent",
    "codeFrame",
    "sourceMap",
    "inputSourceMap",
  ]);
  const result = JSON.stringify({ ...snapshot, files }, (k, v) => {
    if (hidden.has(k)) return undefined;
    if (k === "message" && typeof v === "string") return v.split(/\r?\n/)[0];
    return v;
  });
  assert(Buffer.byteLength(result) < 95 * 1024 * 1024, "Report too large");
  assert(
    !/\/home\/runner\/|-----BEGIN [A-Z ]*PRIVATE KEY-----|github_pat_|gh[pousr]_[A-Za-z0-9]{30}|AIza[0-9A-Za-z_-]{35}|Bearer [A-Za-z0-9._-]{16}/.test(
      result,
    ),
    "Unsafe public data",
  );
  return result;
}

function record(root, event, snapshot, browser) {
  const index = path.join(root, "index.json");
  const data = fs.existsSync(index)
    ? JSON.parse(fs.readFileSync(index))
    : { schemaVersion: 1, mode: "analysis", branches: [] };
  assert(data.mode === "analysis" && data.schemaVersion === 1);
  const find = (name) => data.branches.find((b) => b.name === name);
  const save = () => fs.writeFileSync(index, JSON.stringify(data, null, 2) + "\n");
  const { branch, commit, date } = event;
  assert(Number.isFinite(Date.parse(date)));
  let entry = find(branch);
  if (event.deleted) {
    if (!entry || entry.status !== "active") return false;
    Object.assign(entry, { status: "deleted", closedAt: date });
    save();
    return true;
  }
  assert(branch === "dev" || branch.startsWith("migration/"));
  if (entry?.reports.some((r) => r.commit === commit)) return false;
  const json = publicReport(snapshot, event);
  const first = data.branches.length === 0;
  if (first) {
    assert.equal(branch, "dev");
    assert.equal(event.head, "chore/quality-infrastructure");
    data.baseline = commit;
    fs.mkdirSync(path.join(root, "baseline"), { recursive: true });
    for (const name of ["login.png", "classroom.png"]) {
      const png = fs.readFileSync(path.join(browser, name));
      assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
      fs.writeFileSync(path.join(root, "baseline", name), png);
    }
  }
  if (!entry) {
    entry = {
      name: branch,
      id: createHash("sha256").update(branch).digest("hex"),
      createdAt: date,
      reports: [],
    };
    data.branches.push(entry);
  }
  if (!entry.closedAt || date > entry.closedAt) {
    entry.status = "active";
    delete entry.closedAt;
    delete entry.mergedInto;
    delete entry.mergeCommit;
  }
  const source = find(event.head);
  if (source && source !== entry && event.closed) {
    Object.assign(source, {
      status: "merged",
      mergedInto: branch,
      mergeCommit: commit,
      closedAt: date,
    });
  }
  const file = "branches/" + entry.id + "/reports/" + commit + ".json";
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), json, { flag: "wx" });
  entry.reports.push({ id: commit, commit, date, file, pr: event.pr, title: event.title });
  entry.reports.sort((a, b) => a.date.localeCompare(b.date));
  save();
  return true;
}
if (require.main === module) {
  const event = JSON.parse(fs.readFileSync(process.argv[3]));
  const snapshot = event.deleted
    ? null
    : JSON.parse(fs.readFileSync(".quality-results/analysis/dashboard-snapshot.json"));
  record(process.argv[2], event, snapshot, ".quality-results/browser");
}
module.exports = { record, publicReport };
