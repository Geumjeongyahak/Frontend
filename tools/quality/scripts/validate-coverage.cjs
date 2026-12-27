const fs = require('node:fs');
const path = require('node:path');
const { trackedSources } = require('./scope.cjs');

const metrics = ['lines', 'statements', 'functions', 'branches'];

function hasNoCounters(file, text) {
  const ts = require('typescript');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  return !source.parseDiagnostics.length && source.statements.every(n =>
    ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) ||
    ts.isExportDeclaration(n) || (ts.isImportDeclaration(n) && !!n.importClause)
  );
}

function validateReports({ provider, root, paths, summary, details, createFileCoverage }) {
  const expected = new Set(paths);
  const relative = p => path.relative(root, path.resolve(root, p)).split(path.sep).join('/');
  const summaryByPath = new Map();
  const detailsByPath = new Map();
  const problems = [], nonExecutable = [];
  for (const [key, entry] of Object.entries(summary ?? {})) {
    if (key === 'total') continue;
    const p = relative(key);
    if (summaryByPath.has(p)) problems.push(`Duplicate summary path: ${p}`);
    summaryByPath.set(p, entry);
  }
  for (const [key, entry] of Object.entries(details ?? {})) {
    const p = relative(key);
    if (detailsByPath.has(p)) problems.push(`Duplicate detail path: ${p}`);
    if (typeof entry?.path !== 'string' || relative(entry.path) !== p) problems.push(`Detail path mismatch: ${p}`);
    detailsByPath.set(p, entry);
  }
  const unexpected = [...new Set([...summaryByPath.keys(), ...detailsByPath.keys()])].filter(p => !expected.has(p));
  for (const p of unexpected) problems.push(`Outside analysis scope: ${p}`);
  const totals = Object.fromEntries(metrics.map(k => [k, { total: 0, covered: 0 }]));
  function validCount(count) {
    return Number.isInteger(count?.total) && Number.isInteger(count?.covered) && count.covered >= 0 && count.total >= count.covered;
  }
  for (const p of expected) {
    const row = summaryByPath.get(p), detail = detailsByPath.get(p);
    if (!row && !detail && provider === 'istanbul' && hasNoCounters(p, fs.readFileSync(path.join(root,p),'utf8'))) {
      nonExecutable.push(p);
      continue;
    }
    if (!row || !detail) { problems.push(`Missing coverage report: ${p}`); continue; }
    let computed;
    try { computed = createFileCoverage(detail).toSummary().data; }
    catch (e) { problems.push(`Malformed coverage evidence: ${p}: ${e.message}`); continue; }
    for (const k of metrics) {
      if (!validCount(row[k]) || !validCount(computed[k]) || row[k].total !== computed[k].total || row[k].covered !== computed[k].covered) {
        problems.push(`Coverage count mismatch: ${p}: ${k}`); continue;
      }
      totals[k].total += row[k].total;
      totals[k].covered += row[k].covered;
    }
  }
  for (const k of metrics) {
    const actual = summary?.total?.[k];
    if (!validCount(actual) || actual.total !== totals[k].total || actual.covered !== totals[k].covered) problems.push(`Aggregate count mismatch: ${k}`);
  }
  if (!expected.size) problems.push('Analysis scope is empty');
  return { valid: problems.length === 0, files: expected.size, nonExecutable, totals, problems };
}

function main() {
  const root = path.resolve(__dirname, '../../..');
  const provider = process.argv[2] ?? 'v8';
  if (!['v8', 'istanbul'].includes(provider)) throw new Error('Unrecognized provider');
  const dir = path.join(root, `.quality-results/coverage-${provider}`);
  const read = filename => JSON.parse(fs.readFileSync(path.join(dir, filename), 'utf8'));
  // Both Vitest providers emit Istanbul-compatible JSON. Its locked library is
  // provided by the coverage package, and recomputes counts from the hit maps.
  const { createFileCoverage } = require('istanbul-lib-coverage');
  const result = validateReports({ provider, root, paths: trackedSources(root), summary: read('coverage-summary.json'), details: read('coverage-final.json'), createFileCoverage });
  fs.writeFileSync(path.join(dir, 'validation.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  return result.valid ? 0 : 1;
}

if (require.main === module) process.exitCode = main();
module.exports = { hasNoCounters, validateReports, metrics };
