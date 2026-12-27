const fs = require("node:fs");
const { validateSnapshot } = require("../analyzer/contract.cjs");

const required = [
  "complexity",
  "dependencies",
  "eslint",
  "knip",
  "typescript",
  "coverage:v8",
  "coverageEvidence:v8",
  "coverage:istanbul",
  "coverageEvidence:istanbul",
  "sonar",
  "sonarIssues",
  "sonarDuplicationEvidence",
];
function failedTools(snapshot) {
  const keys = snapshot.analysis?.mode === "analysis" ? [...required, "playwright"] : required;
  return keys.filter((key) => snapshot.analysis?.tools?.[key]?.status !== "success");
}
if (require.main === module) {
  const snapshot = validateSnapshot(
    JSON.parse(fs.readFileSync(".quality-results/analysis/dashboard-snapshot.json", "utf8")),
  );
  const failed = failedTools(snapshot);
  const mode = process.argv[2] === "--mode" ? process.argv[3] : "verification";
  if (
    !["verification", "analysis"].includes(mode) ||
    snapshot.analysis.mode !== mode ||
    failed.length
  ) {
    console.error("Required verification tools missing or failed:", failed.join(", "));
    process.exitCode = 1;
  } else {
    if (mode === "analysis") {
      const { execFileSync } = require("node:child_process");
      const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
      if (
        snapshot.analysis.commit !== sha ||
        snapshot.analysis.runId !== process.env.GITHUB_RUN_ID ||
        snapshot.analysis.branch !== process.env.QUALITY_BRANCH ||
        !snapshot.analysis.browser
      )
        throw Error("Unverified measurement identity or Playwright evidence");
    }
    const { auditSnapshot, validateProvenance } = require("../analyzer/audit.cjs");
    validateProvenance(snapshot);
    auditSnapshot(snapshot);
    console.log("Validated metrics and evidence for " + snapshot.scopes.length + " scopes");
  }
}
module.exports = { failedTools, required };
