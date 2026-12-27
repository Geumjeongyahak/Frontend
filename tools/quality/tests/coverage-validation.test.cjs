const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { validateReports, metrics } = require('../scripts/validate-coverage.cjs');

const root = process.cwd();
const p = 'app/[id]/page.tsx';
const absolute = path.resolve(root, p);
const count = Object.fromEntries(metrics.map(k => [k, {total: 2, covered: 1}]));
const fixture = () => ({ root, paths: [p], summary: {total: structuredClone(count), [absolute]: structuredClone(count)}, details: {[absolute]: {path: absolute, counts: structuredClone(count)}}, createFileCoverage: detail => ({toSummary: () => ({data: detail.counts})}) });

test('validates counts and handles Next route path literally', () => {
  assert.equal(validateReports(fixture()).valid, true);
});

test('rejects missing evidence and percentages without matching counts', () => {
  const f = fixture();
  f.summary[absolute].branches.covered = 2;
  assert.ok(validateReports(f).problems.some(p => p.includes('Coverage count mismatch')));
  f.details = {};
  assert.ok(validateReports(f).problems.some(p => p.includes('Missing coverage report')));
});

test('rejects outside-scope files and incorrect global totals', () => {
  const f = fixture();
  f.summary['test/fixture.ts'] = count;
  f.summary.total.lines.total = 10;
  const result = validateReports(f);
  assert.ok(result.problems.some(p => p.includes('Outside analysis scope')));
  assert.ok(result.problems.some(p => p.includes('Aggregate count mismatch')));
});
