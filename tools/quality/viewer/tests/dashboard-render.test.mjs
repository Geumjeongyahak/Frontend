import { sanitizePhaseEvidence } from "../scripts/phase-evidence.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";
import React from "react";
import ts from "typescript";
import { renderToStaticMarkup } from "react-dom/server";
// Compile trusted local application modules only. This test requires no browser,
// remote endpoint, fixture uploads, or network access.
const require = createRequire(import.meta.url);
const compiled = buildSync({
  stdin: {
    contents:
      'export { PhaseEvidenceView } from "./dashboard/src/PhaseEvidenceView"; export {Dashboard} from "./dashboard/src/main"; export {Diagnostics,ThresholdRanges} from "./dashboard/src/Diagnostics"; export {EvidencePanel,collectEvidence} from "./dashboard/src/Evidence"; export {buildVariables,coverageUnits} from "./dashboard/src/InputEvidence"; export {metric,defs,support,scopeNavigation,historyPointState,deltaTone,deltaLabel,compare} from "./dashboard/src/model";',
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  loader: { ".css": "empty" },
  write: false,
});
const module = { exports: {} };
new Function("require", "module", "exports", compiled.outputFiles[0].text)(
  (specifier) =>
    specifier === "virtual:migration-data"
      ? { available: false }
      : specifier.endsWith(".css")
        ? {}
        : require(specifier),
  module,
  module.exports,
);
const {
  PhaseEvidenceView,
  Dashboard,
  Diagnostics,
  ThresholdRanges,
  EvidencePanel,
  collectEvidence,
  buildVariables,
  coverageUnits,
  metric,
  support,
  scopeNavigation,
  historyPointState,
  deltaTone,
  deltaLabel,
  compare,
} = module.exports;
const actual = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
const manifest = JSON.parse(fs.readFileSync("dashboard/public/data/index.json", "utf8"));
const demos = manifest.branches
  .find((b) => b.demo)
  .reports.filter((r) => !r.demoTemplate)
  .map((r) => ({
    r,
    snapshot: JSON.parse(fs.readFileSync("dashboard/public/data/" + r.file, "utf8")),
  }));
const noop = () => {};
function render(scope, snapshot, k, provider, coverage, reference) {
  const report = {
    id: "current",
    pr: null,
    commit: snapshot.analysis.commit,
    branch: snapshot.analysis.branch,
    title: "verification",
    date: snapshot.analysis.measuredAt,
    snapshot,
  };
  const m = metric(scope, k, provider, coverage);
  const rows = collectEvidence(m, k, snapshot, scope, provider, coverage);
  const vars = buildVariables(m, k, snapshot, scope, provider, coverage, rows);
  const props = {
    scope,
    report,
    k,
    provider,
    coverage,
    baseline: !!reference,
    reference,
    latest: true,
    open: noop,
    select: noop,
  };
  const html = renderToStaticMarkup(
    React.createElement(
      React.Fragment,
      null,
      React.createElement(Diagnostics, props),
      React.createElement(EvidencePanel, { ...props, keyName: k, snapshot, m }),
      React.createElement(ThresholdRanges, { k }),
    ),
  );
  assert.equal(
    (html.match(/class="metric-diagnostic-grid(?: |")/g) || []).length,
    1,
    scope.id + "/" + k + " must have exactly one diagnostic region",
  );
  if (m.status === "measured") {
    assert.ok(vars.length, scope.id + "/" + k + " lacks variables");
    assert.equal(
      (html.match(/class="ev-outline v1-variable-outline"/g) || []).length,
      1,
      scope.id + "/" + k + " must have exactly one variable outline",
    );
    if (k !== "cycles")
      assert.ok(
        html.includes("v1-numeric-math"),
        scope.id + "/" + k + " lacks numeric calculation",
      );
  }
  assert.ok(!html.includes("katex-error"), scope.id + "/" + k + " invalid mathematical markup");
  assert.ok(
    !html.includes(">NaN<") && !html.includes(">undefined<"),
    scope.id + "/" + k + " invalid numeric presentation",
  );
  if (
    k === "dup" &&
    m.value > 0 &&
    snapshot.sonar.duplicateGroups?.some((g) => g.some((b) => scope.paths.includes(b.path)))
  ) {
    assert.ok(
      rows.some((r) => r.duplication?.length >= 2),
      scope.id + " lost paired duplicate evidence",
    );
  }
  if (k === "coverage" && m.status === "measured") {
    assert.equal(vars[0].value, m.inputs.covered.toLocaleString("ko-KR") + "개");
    assert.equal(vars[1].value, m.inputs.total.toLocaleString("ko-KR") + "개");
    for (const f of m.evidence) {
      const units = coverageUnits(snapshot, provider, coverage, f.path);
      if (units) {
        assert.equal(units.length, f.total, provider + "/" + coverage + "/" + f.path + " total");
        assert.equal(
          units.filter((u) => u.hit > 0).length,
          f.covered,
          provider + "/" + coverage + "/" + f.path + " hits",
        );
      }
    }
  }
}
test("renders all 471 actual scope/metric combinations and 112 coverage variants without a browser", () => {
  let count = 0,
    covers = 0;
  for (const scope of actual.scopes)
    for (const k of support[scope.kind]) {
      render(scope, actual, k, "v8", "lines");
      count++;
      if (k === "coverage")
        for (const p of ["v8", "istanbul"])
          for (const c of ["lines", "statements", "functions", "branches"]) {
            render(scope, actual, k, p, c);
            covers++;
          }
    }
  assert.equal(count, 471);
  assert.equal(covers, 112);
});
test("renders every demo template and every supported scope/metric with its own real/synthetic evidence", () => {
  let n = 0,
    covers = 0;
  for (const { snapshot } of demos)
    for (const scope of snapshot.scopes)
      for (const k of support[scope.kind]) {
        render(scope, snapshot, k, "v8", "lines");
        n++;
        if (k === "coverage")
          for (const p of ["v8", "istanbul"])
            for (const c of ["lines", "statements", "functions", "branches"]) {
              render(scope, snapshot, k, p, c);
              covers++;
            }
      }
  console.log("Rendered demo combinations:", n, "coverage variants:", covers);
  assert.equal(demos.length, 8);
  assert.ok(n >= 8 * 400);
});
test("historical scope fallback, latest restoration, and incomparable values use distinct states", () => {
  const fn = actual.scopes.find((x) => x.name === "deepCase"),
    prior = structuredClone(actual);
  prior.scopes = prior.scopes.filter((x) => x.id !== fn.id);
  prior.functions = prior.functions.filter((x) => x.id !== fn.id);
  const expanded = new Set(["root", "dir:src", "dir:src/advanced", "file:src/advanced/cases.ts"]);
  const next = scopeNavigation(fn, actual, prior, expanded, "cog");
  assert.equal(next.scope.id, "file:src/advanced/cases.ts");
  assert.equal(next.key, "cogMax");
  assert.ok(next.fallback.includes("deepCase"));
  const latest = scopeNavigation(fn, actual, actual, expanded, "cog");
  assert.equal(latest.scope.id, fn.id);
  assert.equal(latest.key, "cog");
  assert.equal(latest.fallback, "");
  for (const id of expanded) assert.ok(latest.expanded.has(id));
  const report = (id, snapshot) => ({
    id,
    pr: 1,
    title: id,
    date: "2026-12-27",
    snapshot,
    branch: "dev",
    commit: null,
  });
  const a = report("latest", actual),
    b = report("prior", prior);
  assert.equal(historyPointState(b, undefined, a, fn, "cog", "v8", "lines").state, "함수 없음");
  assert.equal(historyPointState(b, a, a, fn, "cog", "v8", "lines").state, "삭제");
  assert.equal(historyPointState(a, b, a, fn, "cog", "v8", "lines").lifecycle, "생성");
  const missing = structuredClone(actual);
  missing.scopes.find((s) => s.id === fn.id).metrics.cog = {
    ...fn.metrics.cog,
    value: null,
    status: "not_measured",
    reason: "Test only",
  };
  assert.equal(
    historyPointState(report("missing", missing), a, a, fn, "cog", "v8", "lines").state,
    "미측정",
  );
  assert.equal(deltaTone("modularity", 0.2), "neutral");
  assert.equal(deltaLabel("coverage", null, false), "비교 없음");
  assert.equal(deltaLabel("coverage", null, true), "비교 불가");
  const changed = structuredClone(actual);
  changed.analysis.measurementPolicy = "test-only-changed";
  const root = actual.scopes[0];
  assert.equal(compare(a, root, "cycles", report("changed", changed), "v8", "lines").delta, null);
});

test("dashboard siblings have distinct reconciliation keys and complete dashboard contains single regions", () => {
  const source = ts.createSourceFile(
    "main.tsx",
    fs.readFileSync("dashboard/src/main.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const regions = [];
  const visit = (n) => {
    if (
      ts.isJsxSelfClosingElement(n) &&
      ["Diagnostics", "EvidencePanel"].includes(n.tagName.getText(source))
    ) {
      const key = n.attributes.properties.find(
        (p) => ts.isJsxAttribute(p) && p.name.getText(source) === "key",
      );
      assert.ok(key, n.tagName.getText(source) + " lacks reconciliation key");
      regions.push({ name: n.tagName.getText(source), key: key.initializer.getText(source) });
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
  assert.equal(regions.length, 2);
  assert.match(regions.find((r) => r.name === "Diagnostics").key, /diagnostics:/);
  assert.match(regions.find((r) => r.name === "EvidencePanel").key, /evidence:/);
  assert.notEqual(regions[0].key, regions[1].key);
  const report = {
    id: "current",
    pr: null,
    commit: actual.analysis.commit,
    branch: "dev",
    title: "verification",
    date: actual.analysis.measuredAt,
    snapshot: actual,
  };
  const store = {
    mode: "verification",
    branches: [{ name: "dev", status: "active", reports: [report] }],
  };
  const html = renderToStaticMarkup(React.createElement(Dashboard, { store }));
  for (const re of [
    /class="v1-detail detail"/g,
    /class="v1-section v1-history"/g,
    /class="metric-diagnostic-grid(?: |")/g,
    /class="ev-outline v1-variable-outline"/g,
  ]) {
    assert.equal(
      (html.match(re) || []).length,
      1,
      String(re) + " must occur exactly once in the full Dashboard",
    );
  }
});

test("records model assignments per merged PR without inferring actual model usage", () => {
  const entry = { task: "P10-01", mergeCommit: "a".repeat(40) };
  const evidence = sanitizePhaseEvidence({
    completed: [
      { ...entry, pr: 12, assignment: "luna-high" },
      { ...entry, pr: 13, assignment: "astra-medium" },
      { ...entry, pr: 14 },
      { ...entry, pr: 15, assignment: "private@example.test" },
      { ...entry, pr: "../unsafe", assignment: "luna-high" },
    ],
  });
  assert.doesNotMatch(JSON.stringify(evidence), /private|unsafe/);
  const html = renderToStaticMarkup(React.createElement(PhaseEvidenceView, { evidence }));
  assert.match(html, /GPT-6 Luna High 1건 · GPT-6.3 Astra Medium 1건 · 미기록 2건/);
  assert.match(html, /실제 실행 모델과 추론 수준, 사용량, 정책 준수 여부는 확인할 수 없습니다/);
  for (const [pr, model] of [
    [12, "GPT-6 Luna High"],
    [13, "GPT-6.3 Astra Medium"],
    [14, "미기록"],
    [15, "미기록"],
  ]) {
    const row = html.split("<li>").find((line) => line.includes("PR #" + pr + "<"));
    assert.ok(row?.includes('href="https://github.com/Geumjeongyahak/Frontend/pull/' + pr + '"'));
    assert.ok(row.includes("배정 " + model));
  }
});
