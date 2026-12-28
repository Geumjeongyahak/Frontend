const commit = (value) => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
function visualEvidence(metadata, annotations) {
  if (
    metadata.visualEvidence !== 1 ||
    annotations.length !== 1 ||
    !commit(metadata.frontendCommit) ||
    !commit(metadata.backendCommit)
  )
    throw Error("Missing checked-out revisions or visual results");
  const compare = metadata.baseline !== "capture-only";
  if (compare && !commit(metadata.baseline)) throw Error("Missing history revision");
  const data = JSON.parse(annotations[0].description);
  const { width, height } = data.viewport;
  if (
    data.browserName !== "chromium" ||
    typeof data.browserVersion !== "string" ||
    !/^\d+(?:\.\d+){1,3}$/.test(data.browserVersion) ||
    ![width, height].every((n) => Number.isSafeInteger(n) && n > 0) ||
    !Number.isFinite(data.deviceScaleFactor) ||
    data.deviceScaleFactor <= 0 ||
    data.locale !== "ko-KR" ||
    data.timezoneId !== "Asia/Seoul" ||
    !Array.isArray(data.screens) ||
    data.screens.length !== 2
  )
    throw Error("Invalid visual environment");
  const screens = ["login", "classroom"].map((name) => {
    const screen = data.screens.find((s) => s.name === name);
    if (
      !screen ||
      !digest(screen.actualSha256) ||
      (compare
        ? !digest(screen.baselineSha256) ||
          !Number.isFinite(screen.maxDiffPixelRatio) ||
          screen.maxDiffPixelRatio < 0 ||
          screen.maxDiffPixelRatio > 1
        : screen.baselineSha256 !== null || screen.maxDiffPixelRatio !== null)
    )
      throw Error("Invalid screen evidence");
    return {
      name,
      status: compare ? "passed" : "captured",
      actualSha256: screen.actualSha256,
      baselineSha256: screen.baselineSha256,
      maxDiffPixelRatio: screen.maxDiffPixelRatio,
    };
  });
  return {
    frontendCommit: metadata.frontendCommit,
    backendCommit: metadata.backendCommit,
    browserName: data.browserName,
    browserVersion: data.browserVersion,
    viewport: { width, height },
    deviceScaleFactor: data.deviceScaleFactor,
    locale: data.locale,
    timezoneId: data.timezoneId,
    mode: compare ? "compare" : "capture-only",
    baselineHistoryCommit: compare ? metadata.baseline : null,
    screens,
  };
}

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
  const annotations = [];
  let visual;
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
        annotations.push(...(test.annotations ?? []).filter((a) => a.type === "quality-visual"));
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
    const metadata = report.config?.metadata;
    if (metadata?.visualEvidence !== undefined) visual = visualEvidence(metadata, annotations);
  } catch {
    return null;
  }
  if (cases.length !== stats.expected) return null;
  return {
    cases,
    ...(visual ? { visual } : {}),
    passed: cases.length,
    durationMs: stats.duration,
    version: report.config?.version ?? null,
  };
}
module.exports = { summarizeBrowser };
