const test = require("node:test");
const assert = require("node:assert/strict");
const { auditCoverage, compare } = require("../analyzer/audit.cjs");
const { summarizeBrowser } = require("../analyzer/browser.cjs");
const { failedTools, required } = require("../scripts/verify-structural.cjs");

test("coverage evidence must match each file, including zero-denominator rows", () => {
  const rows = [
    { path: "a.ts", covered: 2, total: 4 },
    { path: "b.ts", covered: 0, total: 0 },
  ];
  const keys = ["lines", "statements", "functions", "branches"];
  const map = new Map(
    rows.map((row) => [row.path, Object.fromEntries(keys.map((k) => [k, { ...row }]))]),
  );
  const measured = {
    status: "measured",
    value: 50,
    inputs: { covered: 2, total: 4 },
    evidence: rows,
  };
  const s = {
    id: "root",
    paths: rows.map((r) => r.path),
    coverage: { v8: Object.fromEntries(keys.map((k) => [k, measured])) },
  };
  auditCoverage(s, "v8", map);
  rows[0].covered = 1;
  assert.throws(() => auditCoverage(s, "v8", map), /hit map/);
  rows[0].covered = 2;
  measured.inputs.total = 5;
  assert.throws(() => auditCoverage(s, "v8", map), /totals/);
});

test("zero, missing and inapplicable metrics are distinct", () => {
  compare({ status: "measured", value: 0 }, 0, "zero");
  compare({ status: "not_applicable", value: null }, null, "no denominator");
  assert.throws(() => compare({ status: "measured", value: 0 }, null, "invalid"), /invalid/);
  assert.throws(() => compare({ status: "measured", value: 42 }, 0, "changed"), /changed/);
});

test("official analysis requires verified browser tests and both coverage providers", () => {
  const tools = Object.fromEntries(required.map((k) => [k, { status: "success" }]));
  const x = { analysis: { mode: "analysis", tools } };
  assert.deepEqual(failedTools(x), ["playwright"]);
  tools.playwright = { status: "success" };
  delete tools["coverage:istanbul"];
  assert.deepEqual(failedTools(x), ["coverage:istanbul"]);
});
test("Playwright summary rejects skipped and retried tests and excludes logs", () => {
  const result = { status: "passed", duration: 42, stdout: ["private text"] };
  const t = {
    projectName: "browser",
    status: "expected",
    expectedStatus: "passed",
    results: [result],
  };
  const report = {
    stats: { expected: 1, skipped: 0, flaky: 0, unexpected: 0, duration: 42 },
    errors: [],
    suites: [{ specs: [{ title: "sign in", file: "spec.ts", line: 1, ok: true, tests: [t] }] }],
  };
  assert.equal(summarizeBrowser(report).passed, 1);
  assert.doesNotMatch(JSON.stringify(summarizeBrowser(report)), /private/);
  t.results.push(result);
  assert.equal(summarizeBrowser(report), null);
  t.results.pop();
  report.stats.skipped = 1;
  assert.equal(summarizeBrowser(report), null);
});

test("the coverage audit distinguishes documented empty scopes from missing results", () => {
  const metric = {
    status: "not_applicable",
    value: null,
    inputs: { covered: 0, total: 0, nonExecutable: ["api/model.ts"] },
    evidence: [],
  };
  const scope = {
    id: "file:api/model.ts",
    paths: ["api/model.ts"],
    coverage: {
      istanbul: { lines: metric, statements: metric, branches: metric, functions: metric },
    },
  };
  auditCoverage(scope, "istanbul", new Map());
  metric.inputs.nonExecutable = [];
  assert.throws(() => auditCoverage(scope, "istanbul", new Map()), /unexplained/);
});
