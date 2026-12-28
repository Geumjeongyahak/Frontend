import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const compiled = buildSync({
  stdin: {
    contents:
      'export * from "./dashboard/src/Evidence";export {coverageUnits, buildVariables} from "./dashboard/src/InputEvidence";',
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
});
const module = { exports: {} };
new Function("require", "module", "exports", compiled.outputFiles[0].text)(
  createRequire(import.meta.url),
  module,
  module.exports,
);
const { collectEvidence, coverageUnits, buildVariables, actualCalculation, EvidencePanel } =
  module.exports;
const path = "test.ts";
const scope = { kind: "file", id: "file:" + path, path };
const location = { start: { line: 5 }, end: { line: 5 } };
const snapshot = {
  files: [{ path, lines: 24 }],
  analysis: { mode: "analysis" },
  classes: [],
  functions: [],
  scopes: [],
  issues: { sonar: [] },
  graph: { fileEdges: [] },
};
function measured(value, inputs, evidence = []) {
  return { value, inputs, evidence, status: "measured", limitations: [], tool: "test" };
}
for (const provider of ["v8", "istanbul"]) {
  test(provider + " preserves distinct units even when their file and line ranges coincide", () => {
    const data = {
      path,
      statementMap: { 1: location, 2: location },
      s: { 1: 0, 2: 0 },
      branchMap: {
        10: { locations: [location, location] },
        20: { locations: [location, location] },
      },
      b: { 10: [0, 1], 20: [0, 1] },
      fnMap: { a: { name: "same", loc: location }, b: { name: "same", loc: location } },
      f: { a: 0, b: 0 },
    };
    const s = { ...snapshot, coverageDetails: { [provider]: { [path]: data } } };
    for (const [kind, total, covered] of [
      ["lines", 1, 0],
      ["statements", 2, 0],
      ["branches", 4, 2],
      ["functions", 2, 0],
    ]) {
      const m = measured((100 * covered) / total, { total, covered }, [{ path, covered, total }]);
      const units = coverageUnits(s, provider, kind, path);
      const rows = collectEvidence(m, "coverage", s, scope, provider, kind);
      const uncovered = rows.filter((x) => x.description.startsWith("미실행"));
      assert.equal(uncovered.length, total - covered, kind);
      assert.equal(new Set(uncovered.map((x) => x.unitId)).size, total - covered, kind);
      assert.deepEqual(
        uncovered.map((x) => x.unitId),
        units.filter((x) => !x.hit).map((x) => x.row.unitId),
      );
      const vars = buildVariables(m, "coverage", s, scope, provider, kind, rows);
      assert.deepEqual(
        vars.map((v) => v.groups[0].rows.length),
        [covered, total, total - covered],
      );
    }
  });
}
test("missing branch line numbers stay measurable but do not imply a known position", () => {
  const s = {
    ...snapshot,
    coverageDetails: {
      v8: { [path]: { branchMap: { 9: { locations: [{ start: {}, end: {} }] } }, b: { 9: [0] } } },
    },
  };
  const m = measured(0, { total: 1, covered: 0 }, [{ path, covered: 0, total: 1 }]);
  const html = renderToStaticMarkup(
    React.createElement(EvidencePanel, {
      snapshot: s,
      scope,
      m,
      keyName: "coverage",
      provider: "v8",
      coverage: "branches",
    }),
  );
  assert.match(html, /위치 미확인/);
});
test("class and function S3776 details exclude foreign methods and nested functions", () => {
  const location = (startLine, endLine) => ({ path, startLine, endLine });
  const fn = (id, start, end) => ({ id, name: id, location: location(start, end) });
  const s = {
    ...snapshot,
    classes: [
      { id: "A", name: "A", methods: ["method1"], location: location(1, 10) },
      { id: "B", name: "B", methods: ["method2"], location: location(11, 16) },
    ],
    functions: [
      fn("method1", 2, 9),
      fn("nested", 3, 5),
      fn("method2", 12, 15),
      fn("outside", 18, 19),
    ],
    issues: {
      sonar: [2, 3, 12, 18].map((line) => ({
        rule: "typescript:S3776",
        component: "project:" + path,
        textRange: { startLine: line, endLine: line },
        message: "issue-" + line + "-detail",
      })),
    },
  };
  for (const [selection, key] of [
    [{ ...s.classes[0], kind: "class" }, "cogMax"],
    [{ ...s.functions[0], kind: "fn" }, "cog"],
  ]) {
    const m = measured(7, { values: [{ id: "method1", value: 7 }] });
    const html = renderToStaticMarkup(
      React.createElement(EvidencePanel, {
        snapshot: s,
        scope: selection,
        m,
        keyName: key,
        provider: "v8",
        coverage: "lines",
      }),
    );
    assert.match(html, /issue-2-detail/);
    assert.doesNotMatch(html, /issue-(3|12|18)-detail/);
  }
});
test("maximum calculation puts a late maximum first and marks truncation consistently", () => {
  const values = Array.from({ length: 21 }, (_, i) => ({
    id: String(i),
    value: i + 1,
    groups: i + 1,
  }));
  for (const key of ["ccMax", "cogMax", "lcomMax"]) {
    const m = measured(21, { values, classes: values });
    const expected = "max(21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, …) = 21";
    assert.equal(actualCalculation(m, key), expected);
    const html = renderToStaticMarkup(
      React.createElement(EvidencePanel, {
        snapshot,
        scope,
        m,
        keyName: key,
        provider: "v8",
        coverage: "lines",
      }),
    );
    assert.ok(html.includes(expected));
    assert.ok(html.includes("21,\\,20,\\,19"));
    assert.deepEqual(
      values.map((x) => x.value),
      Array.from({ length: 21 }, (_, i) => i + 1),
    );
  }
});
