const fs = require("node:fs");
const path = require("node:path");
const { trackedSources } = require("./scope.cjs");

function validateLint(code, rows, expected) {
  if (![0, 1].includes(code) || !Array.isArray(rows) || !expected.length) return false;
  const seen = new Set();
  let errors = 0;
  for (const row of rows) {
    if (!row || typeof row.filePath !== "string" || !Array.isArray(row.messages)) return false;
    const p = path.relative(process.cwd(), row.filePath).split(path.sep).join("/");
    if (seen.has(p) || row.fatalErrorCount !== 0 || row.messages.some(m => m.fatal || ![1,2].includes(m.severity))) return false;
    if (row.errorCount !== row.messages.filter(m => m.severity === 2).length ||
        row.warningCount !== row.messages.filter(m => m.severity === 1).length) return false;
    seen.add(p);
    errors += row.errorCount;
  }
  return code === Number(errors > 0) && expected.every(p => seen.has(p));
}
if (require.main === module) {
  const rows = JSON.parse(fs.readFileSync(".quality-results/verify/eslint.json", "utf8"));
  if (!validateLint(Number(process.argv[2]), rows, trackedSources())) throw Error("Invalid or incomplete ESLint measurement");
  console.log("ESLint findings (reported without a quality threshold)", rows.reduce((n,x)=>n+x.errorCount,0), "errors,", rows.reduce((n,x)=>n+x.warningCount,0), "warnings");
}
module.exports = {validateLint};
