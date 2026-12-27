const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');

// Existing formatting debt is deliberately not rewritten. Check only changed
// tracked files, with an explicit base for CI or the index for local checks.
function changedFiles(root, base) {
  const args = ['diff', '--name-only', '--diff-filter=ACMR', '-z'];
  if (base) args.push(base, 'HEAD');
  else args.push('--cached');
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' })
    .split('\0').filter(Boolean);
}

function main() {
  const root = path.resolve(__dirname, '../../..');
  const base = process.argv[2] || process.env.QUALITY_COMPARE_BASE;
  if (base && !/^[0-9a-f]{40}$/i.test(base)) {
    throw new Error('Expected a full Git commit SHA as comparison base');
  }
  const files = changedFiles(root, base).filter(file =>
    /\.(?:[cm]?[jt]sx?|css|scss|md|json|ya?ml)$/.test(file) &&
    !/(^|\/)(?:node_modules|\.next|coverage|\.quality-results)(\/|$)/.test(file) &&
    !/(^|\/)(?:package-lock\.json|next-env\.d\.ts)$/.test(file) &&
    !file.startsWith('tools/quality/'));
  if (!files.length) return 0;
  const prettier = require.resolve('prettier/bin/prettier.cjs', { paths: [root] });
  const result = spawnSync(process.execPath, [prettier, '--check', '--', ...files], {
    cwd: root, stdio: 'inherit',
  });
  if (result.error) throw result.error;
  return result.status ?? 2;
}

if (require.main === module) process.exitCode = main();
module.exports = { changedFiles };
