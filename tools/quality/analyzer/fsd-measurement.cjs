const path = require("node:path");
const { execFileSync } = require("node:child_process");

// This optional report is deliberately independent of the required tool gate.
function collectFsd({
  root,
  metadata,
  mode,
  loadChecker = (dir) => require(path.join(dir, "scripts/migration/check-fsd.cjs")),
}) {
  const unavailable = (reason) => ({
    status: "not_measured",
    mode: ["verification", "analysis"].includes(mode) ? mode : null,
    targetSha: null,
    total: null,
    rules: null,
    reason,
  });
  if (
    !["verification", "analysis"].includes(mode) ||
    metadata?.mode !== mode ||
    !/^[a-f0-9]{40}$/.test(metadata?.commit ?? "")
  ) {
    return unavailable("Missing or mismatched measurement metadata");
  }
  try {
    const git = (...args) =>
      execFileSync("git", args, {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    if (
      git("rev-parse", "HEAD") !== metadata.commit ||
      git("status", "--porcelain", "--untracked-files=normal")
    )
      return unavailable("Checkout does not match the clean measured commit");
  } catch {
    return unavailable("Checkout identity could not be verified");
  }
  let checker;
  try {
    checker = loadChecker(root);
    if (typeof checker?.checkout !== "function" || typeof checker?.check !== "function")
      return unavailable("FSD checker unavailable");
  } catch {
    return unavailable("FSD checker unavailable");
  }
  try {
    const findings = checker.check(checker.checkout(root));
    if (
      !Array.isArray(findings) ||
      findings.some((item) => !/^[a-z][a-z0-9-]*$/.test(item?.rule ?? ""))
    )
      return unavailable("Invalid FSD checker result");
    const counts = new Map();
    for (const { rule } of findings) counts.set(rule, (counts.get(rule) ?? 0) + 1);
    return {
      status: "measured",
      mode,
      targetSha: metadata.commit,
      total: findings.length,
      rules: Object.fromEntries([...counts].sort(([a], [b]) => a.localeCompare(b))),
      reason: null,
    };
  } catch {
    return unavailable("FSD collection failed");
  }
}

module.exports = { collectFsd };
