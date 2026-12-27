const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('../scripts/verify-gate.cjs');

const clean = ['scope', 'lint', 'typecheck', 'test', 'coverage-v8', 'coverage-v8-validation', 'coverage-istanbul', 'coverage-istanbul-validation', 'build']
  .map(name => `${name}\t0`).join('\n');

test('accepts a complete run and enforces format on PRs', () => {
  assert.deepEqual(evaluate(clean, false), { invalid: false, failed: [] });
  assert.deepEqual(evaluate(clean, true).failed, ['format']);
  assert.deepEqual(evaluate(`${clean}\nformat\t0`, true).failed, []);
});

test('fails closed for missing, failed and duplicate results', () => {
  assert.deepEqual(evaluate(clean.replace('test\t0', 'test\t1'), false).failed, ['test']);
  assert.deepEqual(evaluate(clean.replace('build\t0', ''), false).failed, ['build']);
  assert.equal(evaluate(`${clean}\n\nformat\t0\nformat\t1`, true).invalid, true);
});
