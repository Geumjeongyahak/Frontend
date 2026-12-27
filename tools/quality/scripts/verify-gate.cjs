const fs = require('node:fs');

const required = ['scope', 'lint', 'typecheck', 'test', 'coverage-v8', 'coverage-v8-validation', 'coverage-istanbul', 'coverage-istanbul-validation', 'build'];

function evaluate(text, requireFormat) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean).map(row => row.split('\t'));
  const results = new Map(rows);
  const expected = [...required, ...(requireFormat ? ['format'] : [])];
  const invalid = rows.some(row => row.length !== 2) || results.size !== rows.length;
  return { invalid, failed: expected.filter(check => results.get(check) !== '0') };
}

function main() {
  const output = '.quality-results/verify/exit-codes.tsv';
  if (!fs.existsSync(output)) throw new Error('No verification results; install or runner failed');
  const text = fs.readFileSync(output, 'utf8');
  const result = evaluate(text, Boolean(process.env.QUALITY_COMPARE_BASE));
  console.log(text);
  if (result.invalid || result.failed.length) {
    console.error('Verification failed or missing:', result.failed.join(', '));
    return 1;
  }
  return 0;
}

if (require.main === module) process.exitCode = main();
module.exports = { evaluate };
