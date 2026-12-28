const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");

const { branchId, observe, rebuild } = require("./history-order.cjs");
function publicReport(snapshot, event) {
  const { analysis: a } = snapshot;
  assert.equal(snapshot.schemaVersion, "1.0.0");
  assert.equal(a.mode, "analysis");
  assert(!a.demo && a.browser?.passed > 0);
  assert.equal(a.branch, event.branch);
  assert.equal(a.commit, event.commit);
  if (a.browser?.visual) assert.equal(a.browser.visual.frontendCommit, event.commit);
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
    sha256: createHash("sha256")
      .update((source ?? "").replace(/\r\n?/g, "\n"))
      .digest("hex"),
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
  const previous = fs.existsSync(index) ? fs.readFileSync(index, "utf8") : null;
  const data = previous
    ? JSON.parse(previous)
    : { schemaVersion: 1, mode: "analysis", branches: [] };
  assert(data.mode === "analysis" && data.schemaVersion === 1);
  const { branch, commit, date } = event;
  assert(Number.isFinite(Date.parse(date)));
  assert(branch === "dev" || branch.startsWith("migration/"));
  const save = () => {
    rebuild(data);
    const next = JSON.stringify(data, null, 2) + "\n";
    if (previous === next) return false;
    fs.writeFileSync(index, next);
    return true;
  };
  if (event.deleted || event.created) {
    if (!previous || !branch.startsWith("migration/")) return false;
    observe(data, { kind: event.deleted ? "delete" : "create", branch, date });
    return save();
  }
  const entries = data.branches.filter((b) => b.name === branch);
  if (entries.some((b) => b.reports.some((r) => r.commit === commit))) return false;
  assert(Number.isSafeInteger(event.pr) && event.pr > 0 && typeof event.title === "string");
  assert.match(commit, /^[0-9a-f]{40}$/);
  if (event.closed && event.head?.startsWith("migration/") && event.head !== branch)
    observe(data, { kind: "merge", branch: event.head, into: branch, commit, date });
  if (event.failed) {
    if (!previous) return false;
    const gaps = (data.gaps ??= []);
    const next = { branch, commit, pr: event.pr, date, status: "failed", runId: event.run };
    const i = gaps.findIndex((x) => x.branch === branch && x.commit === commit);
    if (i < 0) gaps.push(next);
    else gaps[i] = next;
    return save();
  }
  const json = publicReport(snapshot, event);
  if (!data.branches.length) {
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
  if (data.gaps) data.gaps = data.gaps.filter((g) => g.branch !== branch || g.commit !== commit);
  const id = branchId(branch);
  const file = "branches/" + id + "/reports/" + commit + ".json";
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), json, { flag: "wx" });
  const entry = entries[0] || { name: branch, id, reports: [] };
  if (!entries.length) data.branches.push(entry);
  entry.reports.push({
    id: commit,
    commit,
    date,
    file,
    pr: event.pr,
    title: event.title,
    originalTitle: event.title,
    runId: event.run,
    recoveredAt: event.recoveredAt,
    measuredAt: snapshot.analysis.measuredAt,
  });
  return save();
}
if (require.main === module) {
  const event = JSON.parse(fs.readFileSync(process.argv[3]));
  if (process.env.MEASURE_RESULT && process.env.MEASURE_RESULT !== "success") event.failed = true;
  const snapshot =
    event.deleted || event.created || event.failed
      ? null
      : JSON.parse(fs.readFileSync(".quality-results/analysis/dashboard-snapshot.json"));
  record(process.argv[2], event, snapshot, ".quality-results/browser");
}
module.exports = { record, publicReport };
