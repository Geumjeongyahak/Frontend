// Exclusions come only from the provider-specific AST validation. A skipped
// source must be absent from both reports, and remains part of the file scope.
function indexCoverage(paths, summary, details, validation, relative) {
  const rows = new Map();
  const hits = new Set();
  const excluded = validation?.nonExecutable ?? [];
  if (!validation?.valid || validation.files !== paths.length || !Array.isArray(excluded))
    return null;
  const omitted = new Set(excluded);
  if (omitted.size !== excluded.length || excluded.some((p) => !paths.includes(p))) return null;
  for (const [file, row] of Object.entries(summary)) {
    if (file === "total") continue;
    const p = relative(file);
    if (rows.has(p) || omitted.has(p)) return null;
    rows.set(p, row);
  }
  for (const file of Object.keys(details)) {
    const p = relative(file);
    if (hits.has(p) || omitted.has(p)) return null;
    hits.add(p);
  }
  const expected = paths.filter((p) => !omitted.has(p));
  if (
    rows.size !== expected.length ||
    hits.size !== expected.length ||
    !expected.every((p) => rows.has(p) && hits.has(p))
  )
    return null;
  return { rows, omitted };
}

function coverageInputs(index, scope, key) {
  const nonExecutable = [],
    evidence = [];
  let total = 0,
    covered = 0;
  for (const path of scope) {
    if (index.omitted.has(path)) {
      nonExecutable.push(path);
      continue;
    }
    const count = index.rows.get(path)[key];
    evidence.push({ path, ...count });
    total += count.total;
    covered += count.covered;
  }
  return { inputs: { covered, total, nonExecutable }, evidence };
}
module.exports = { indexCoverage, coverageInputs };
