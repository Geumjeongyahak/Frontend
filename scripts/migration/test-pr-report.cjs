/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, compare, render } = require("./pr-report.cjs");
const sha = "a".repeat(40);
const scenario = (id, status, extra = {}) => ({
  id,
  businessId: "A01",
  status,
  reason: "미실행",
  resumeWhen: "격리 환경",
  commit: sha,
  evidence: ["docs/migration/reports/result.md"],
  ...extra,
});
function matrix(scenarios) {
  return {
    schemaVersion: 1,
    businesses: [{ id: "A01", scenarioIds: scenarios.map((s) => s.id) }],
    routes: [{ scenarioIds: scenarios.map((s) => s.id) }],
    scenarios,
  };
}
test("counts new, removed, changed and unresolved scenarios", () => {
  const a = summarize(
    matrix([scenario("A", "PASS"), scenario("B", "NOT RUN"), scenario("C", "FAIL")]),
  );
  const b = summarize(
    matrix([scenario("A", "FAIL"), scenario("B", "PASS"), scenario("D", "NOT RUN")]),
  );
  assert.equal(a.unresolved, 2);
  assert.equal(b.unresolved, 2);
  const result = compare(a, b);
  assert.deepEqual([result.added, result.removed, result.changed], [1, 1, 2]);
  const text = render(sha, "b".repeat(40), a, b);
  assert.match(text, /신규 1 · 삭제 1 · 상태 변경 2/);
  assert.match(text, /\x60D\x60 \| 없음 \| NOT RUN/);
});
test("missing evidence, bad references and unsafe identifiers remain unresolved", () => {
  const m = matrix([
    scenario("A", "PASS", { evidence: [] }),
    scenario("<script>", "PASS"),
    scenario("B", "N/A", { reason: "" }),
  ]);
  m.routes[0].scenarioIds.push("missing");
  const data = summarize(m);
  assert.equal(data.counts.UNKNOWN, 2);
  assert.equal(data.missingEvidence, 2);
  assert.equal(data.invalid, 3);
  assert.equal(data.missingLinks, 3);
  assert.equal(data.unresolved, 2);
  assert.doesNotMatch(render(sha, sha, null, data, "없음"), /<script>/);
});
test("missing matrices and invalid SHA never imply a passing comparison", () => {
  assert.equal(summarize(null), null);
  assert.equal(summarize({ schemaVersion: 9 }), null);
  const data = summarize(matrix([scenario("A", "PASS")]));
  assert.match(render(sha, sha, null, data, "없음"), /이전 상태와 변경 건수는 미확인/);
  assert.match(render(sha, sha, data, null, "available", "없음"), /PR 매트릭스 미확인/);
  assert.throws(() => render("bad", sha, data, data));
});
