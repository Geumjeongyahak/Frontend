const test = require("node:test");
const assert = require("node:assert/strict");
const { indexCoverage, coverageInputs } = require("../analyzer/coverage.cjs");
const paths = ["api/type.ts", "app/page.tsx"];
const validation = { valid: true, files: 2, nonExecutable: [paths[0]] };
const report = { [paths[1]]: { lines: { total: 5, covered: 2 } } };
const index = (v, hits = report) => indexCoverage(paths, report, hits, v, (p) => p);

test("an AST-confirmed omitted file adds no synthetic coverage hits", () => {
  const result = index(validation);
  const aggregate = coverageInputs(result, paths, "lines");
  assert.deepEqual(aggregate.inputs, { covered: 2, total: 5, nonExecutable: [paths[0]] });
  assert.deepEqual(aggregate.evidence, [{ path: paths[1], total: 5, covered: 2 }]);
  const omitted = coverageInputs(result, [paths[0]], "lines");
  assert.equal(omitted.inputs.total, 0);
  assert.deepEqual(omitted.evidence, []);
});

test("unexplained omissions, duplicates, foreign paths and one-sided hits fail closed", () => {
  for (const nonExecutable of [[], [paths[0], paths[0]], ["other.ts"], [paths[1]]])
    assert.equal(index({ ...validation, nonExecutable }), null);
  assert.equal(index(validation, { ...report, [paths[0]]: {} }), null);
  assert.equal(index(validation, {}), null);
});
