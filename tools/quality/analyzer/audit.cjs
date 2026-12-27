const { isDeepStrictEqual } = require("node:util");
const { createFileCoverage } = require("istanbul-lib-coverage");
const ratio = (n, d) => (d ? n / d : null);
const max = (a) => (a.length ? Math.max(...a) : null);
const unique = (a) => [...new Set(a)];
const count = (a, k) => a.reduce((sum, r) => sum + r[k], 0);
function check(ok, reason) {
  if (!ok) throw Error("Metric audit: " + reason);
}
function compare(m, expected, ctx) {
  if (m.status === "not_measured") return;
  check(
    expected === null
      ? m.status === "not_applicable"
      : m.status === "measured" && Number.isFinite(expected) && Math.abs(expected - m.value) < 1e-8,
    ctx,
  );
}
function auditCoverage(s, provider, summaries) {
  for (const key of ["lines", "statements", "functions", "branches"]) {
    const m = s.coverage[provider][key];
    if (m.status === "not_measured") continue;
    const ctx = s.id + "/" + provider + "/" + key;
    const nonExecutable = s.paths.filter((p) => !summaries.has(p));
    check(
      isDeepStrictEqual(nonExecutable, m.inputs.nonExecutable ?? []),
      ctx + " unexplained provider exclusion",
    );
    const rows = s.paths.filter((p) => summaries.has(p)).map((p) => summaries.get(p)?.[key]);
    check(
      rows.every(Boolean) && m.evidence.length === rows.length,
      ctx + " missing coverage evidence",
    );
    const seen = new Set();
    for (const r of m.evidence) {
      const raw = summaries.get(r.path)?.[key];
      check(
        s.paths.includes(r.path) &&
          !seen.has(r.path) &&
          raw &&
          raw.covered === r.covered &&
          raw.total === r.total,
        ctx + " hit map disagrees with evidence",
      );
      seen.add(r.path);
    }
    const covered = count(rows, "covered"),
      total = count(rows, "total");
    check(m.inputs.covered === covered && m.inputs.total === total, ctx + " totals");
    compare(m, ratio(100 * covered, total), ctx);
  }
}
function validateProvenance(x) {
  const a = x.analysis,
    service = a.versions?.service,
    analyzer = a.versions?.analyzer;
  check(
    a.versions?.node && service?.typescript && service.eslint && service.vitest,
    "service versions",
  );
  check(
    ["v8", "istanbul"].every((p) => service["@vitest/coverage-" + p] === service.vitest),
    "coverage provider version mismatch",
  );
  for (const name of [
    "eslint",
    "typescript-eslint",
    "eslint-plugin-sonarjs",
    "dependency-cruiser",
    "knip",
  ])
    check(analyzer?.[name], "missing analyzer version " + name);
  const digestGroups = a.sonarDigests;
  check(
    a.sonarVersion &&
      a.sonarProfile &&
      Array.isArray(digestGroups) &&
      digestGroups.length === 3 &&
      digestGroups.every((g) => Array.isArray(g) && g.some((v) => /@sha256:[0-9a-f]{64}$/.test(v))),
    "missing Sonar provenance",
  );
  for (const scope of x.scopes) {
    const metrics = [
      ...Object.values(scope.metrics),
      ...Object.values(scope.coverage ?? {}).flatMap((p) => Object.values(p)),
    ];
    check(
      metrics.every((m) => m.status !== "not_measured"),
      "unmeasured metric in " + scope.id,
    );
  }
}
function auditSnapshot(x) {
  const files = new Map(x.files.map((f) => [f.path, f.source.split(/\r?\n/).length]));
  const symbols = new Map([...x.functions, ...x.classes].map((f) => [f.id, f]));
  const index = new Map(x.scopes.map((s) => [s.id, s]));
  const coverage = {};
  for (const provider of ["v8", "istanbul"]) {
    coverage[provider] = new Map();
    if (x.analysis.tools["coverage:" + provider]?.status !== "success") continue;
    for (const [p, detail] of Object.entries(x.coverageDetails[provider])) {
      check(files.has(p) && p === detail.path, "unknown coverage path " + p);
      coverage[provider].set(p, createFileCoverage(detail).toSummary().data);
    }
  }
  const validLoc = (l) =>
    files.has(l?.path) &&
    Number.isInteger(l.startLine) &&
    l.startLine > 0 &&
    l.startLine <= files.get(l.path) &&
    (l.endLine == null ||
      (Number.isInteger(l.endLine) && l.endLine >= l.startLine && l.endLine <= files.get(l.path)));
  for (const issue of x.issues.sonar) {
    const path = issue.component?.slice(issue.project?.length + 1);
    check(
      validLoc({ path, startLine: issue.line, endLine: issue.textRange?.endLine }),
      "invalid Sonar issue location",
    );
    for (const flow of issue.flows ?? [])
      for (const loc of flow.locations ?? []) {
        if (loc.textRange)
          check(
            validLoc({
              path: loc.component?.slice(issue.project?.length + 1) ?? path,
              ...loc.textRange,
            }),
            "invalid Sonar flow location",
          );
      }
  }
  for (const f of symbols.values())
    check(validLoc(f.location) && index.has(f.id), "invalid symbol " + f.id);
  for (const p of files.keys()) check(index.has("file:" + p), "missing file " + p);
  for (const a of [x.issues.lint, x.issues.typeErrors, x.issues.unused])
    for (const i of a)
      check(
        i.kind === "unused_file" ? files.has(i.path) : validLoc(i),
        "invalid diagnostic in " + i.path,
      );
  for (const e of [...x.graph.calls, ...x.graph.classEdges, ...x.graph.fileEdges]) {
    check(index.has(e.from) || files.has(e.from), "unknown edge origin " + e.from);
    check(index.has(e.to) || files.has(e.to), "unknown edge destination " + e.to);
    check(
      validLoc(e.location) && e.location.path === (symbols.get(e.from)?.location.path ?? e.from),
      "invalid edge location " + e.from,
    );
  }
  for (const s of x.scopes) {
    const M = s.metrics,
      fn = symbols.get(s.id);
    const verify = (k, v) => {
      if (M[k]) compare(M[k], v, s.id + "/" + k);
    };
    const ids = new Set(s.paths ?? [s.id]);
    if (s.paths) {
      const expected = [...files.keys()].filter(
        (p) => s.kind === "root" || (s.kind === "file" ? p === s.path : p.startsWith(s.path + "/")),
      );
      check(
        expected.length === s.paths.length && expected.every((p) => ids.has(p)),
        s.id + " scope mismatch",
      );
      for (const p of ["v8", "istanbul"]) auditCoverage(s, p, coverage[p]);
      check(isDeepStrictEqual(M.coverage, s.coverage.v8.lines), s.id + " default coverage");
      for (const [k, raw] of [
        ["unused", x.issues.unused],
        ["typeErrors", x.issues.typeErrors],
        ["lint", x.issues.lint.filter((e) => e.severity === 2)],
        ["lintWarnings", x.issues.lint.filter((e) => e.severity === 1)],
      ]) {
        if (M[k].status === "not_measured") continue;
        const rows = raw.filter((r) => ids.has(r.path));
        check(isDeepStrictEqual(rows, M[k].evidence), s.id + " " + k + " evidence");
        verify(k, rows.length);
      }
      const cycles = x.graph.cycles.filter((g) => g.some((p) => ids.has(p)));
      verify("cycles", cycles.length);
      if (M.cycles.status === "measured")
        check(isDeepStrictEqual(cycles, M.cycles.inputs.groups), s.id + " cycle evidence");
      const classes = x.classes.filter((c) => ids.has(c.location.path) && c.methods.length);
      verify("lcomMax", max(classes.map((c) => index.get(c.id).metrics.lcom4.value)));
      if (M.dup.status !== "not_measured") {
        const rows = s.paths.map((p) => x.sonar.files[p]);
        const d = count(rows, "duplicated_lines"),
          n = count(rows, "lines");
        check(
          d === M.dup.inputs.duplicatedLines && n === M.dup.inputs.totalPhysicalLines,
          s.id + " Sonar totals",
        );
        const distinct = new Set();
        for (const b of M.dup.evidence) {
          check(validLoc(b) && ids.has(b.path), s.id + " duplicate block location");
          for (let l = b.startLine; l <= b.endLine; l++) distinct.add(b.path + ":" + l);
        }
        if (x.analysis.tools.sonarDuplicationEvidence?.status === "success")
          check(distinct.size === d, s.id + " duplicate line union");
        verify("dup", n ? Math.round((1000 * d) / n) / 10 : null);
      }
      if (s.kind === "file") {
        const source = x.files.find((f) => f.path === s.path).source;
        verify("fileLines", files.get(s.path) - Number(!source || source.endsWith("\n")));
        const functions = new Set(
          x.functions.filter((f) => f.location.path === s.path).map((f) => f.id),
        );
        const pairs = unique(
          x.graph.calls
            .filter((e) => functions.has(e.from) && functions.has(e.to) && e.from !== e.to)
            .map((e) => JSON.stringify([e.from, e.to])),
        );
        verify("fnDensity", ratio(pairs.length, functions.size * (functions.size - 1)));
      }
    }
    if (M.ccMax) {
      const selected =
        s.kind === "class"
          ? fn.methods.map((id) => symbols.get(id))
          : x.functions.filter((f) => ids.has(f.location.path));
      for (const key of ["cc", "cog"]) verify(key + "Max", max(selected.map((f) => f[key])));
    }
    if (s.kind === "fn") {
      verify("lines", fn.location.endLine - fn.location.startLine + 1);
      verify("nest", Math.max(0, ...fn.controlLocations.map((l) => l.depth)));
      verify("params", fn.parameters);
      for (const k of ["cc", "cog"]) {
        if (M[k].status !== "measured") continue;
        const e = fn.complexityEvidence[k];
        check(
          validLoc(e) && e.path === fn.location.path && isDeepStrictEqual(M[k].evidence, [e]),
          s.id + " " + k + " finding",
        );
        const match = e.message.match(
          k === "cc" ? /complexity of (\d+)/i : /complexity from (\d+) to/i,
        );
        check(
          match || (k === "cog" && fn.cog === 0 && e.message.startsWith("No positive score")),
          s.id + " complexity message",
        );
        verify(k, match ? Number(match[1]) : 0);
      }
    }
    if (s.kind === "class") {
      verify("methodCount", fn.methods.length);
      const groups = M.lcom4.inputs.groups;
      check(
        isDeepStrictEqual(groups.flat().sort(), [...fn.methods].sort()),
        s.id + " LCOM4 membership",
      );
      verify("lcom4", fn.methods.length ? groups.length : null);
    }
    const edges =
      s.kind === "fn" ? x.graph.calls : s.kind === "class" ? x.graph.classEdges : x.graph.fileEdges;
    const incoming = new Set(),
      outgoing = new Set(),
      internal = [];
    let across = 0;
    for (const e of edges) {
      if (e.from === e.to) continue;
      const a = ids.has(e.from),
        b = ids.has(e.to);
      if (a && b) internal.push(e);
      if (a && !b) {
        across++;
        outgoing.add(e.to);
      }
      if (!a && b) {
        across++;
        incoming.add(e.from);
      }
    }
    for (const k of ["fanin", "classFanIn", "fnFanIn"]) verify(k, incoming.size);
    for (const k of ["fanout", "classFanOut", "fnFanOut"]) verify(k, outgoing.size);
    for (const k of ["instability", "classInstability"])
      verify(k, ratio(outgoing.size, outgoing.size + incoming.size));
    verify("coupling", ratio(across, across + internal.length));
    verify("density", ratio(internal.length, ids.size * (ids.size - 1)));
    if (M.avgFanout)
      verify(
        "avgFanout",
        ratio(edges.filter((e) => ids.has(e.from) && e.from !== e.to).length, ids.size),
      );
    if (M.modularity?.status === "measured") {
      const groups = M.modularity.inputs.groups,
        n = internal.length;
      check(
        isDeepStrictEqual(groups.flat().sort(), [...ids].sort()),
        s.id + " modularity membership",
      );
      let q = 0;
      for (const g of groups) {
        const a = internal.filter((e) => g.includes(e.from)),
          b = internal.filter((e) => g.includes(e.to));
        q += a.filter((e) => g.includes(e.to)).length / n - (a.length * b.length) / (n * n);
      }
      verify("modularity", q);
    }
  }
  return x;
}
module.exports = { auditSnapshot, auditCoverage, compare, validateProvenance };
