// Keep only structured passing test evidence. Do not include absolute paths, logs,
// page contents, credentials, attachment bodies or request headers in snapshots.
function summarizeBrowser(report) {
  const stats = report?.stats;
  if (
    !stats ||
    !Number.isInteger(stats.expected) ||
    stats.expected <= 0 ||
    stats.skipped !== 0 ||
    stats.flaky !== 0 ||
    stats.unexpected !== 0 ||
    !Number.isFinite(stats.duration) ||
    stats.duration < 0 ||
    report.errors?.length
  )
    return null;
  const cases = [];
  function visit(suite) {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests ?? []) {
        if (
          !spec.ok ||
          test.status !== "expected" ||
          test.expectedStatus !== "passed" ||
          test.results?.length !== 1 ||
          test.results[0].status !== "passed"
        )
          throw Error("Browser test did not pass on first attempt");
        const r = test.results[0];
        cases.push({
          title: spec.title,
          file: spec.file,
          line: spec.line,
          project: test.projectName,
          durationMs: r.duration,
        });
      }
    for (const nested of suite.suites ?? []) visit(nested);
  }
  try {
    visit(report);
  } catch {
    return null;
  }
  if (cases.length !== stats.expected) return null;
  return {
    cases,
    passed: cases.length,
    durationMs: stats.duration,
    version: report.config?.version ?? null,
  };
}
module.exports = { summarizeBrowser };
