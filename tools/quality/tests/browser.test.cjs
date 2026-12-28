const { test } = require("node:test");
const assert = require("node:assert/strict");
const { summarizeBrowser } = require("../analyzer/browser.cjs");

function report(compare) {
  const metadata = {
    baseline: compare ? "c".repeat(40) : "capture-only",
    frontendCommit: "a".repeat(40),
    backendCommit: "b".repeat(40),
    visualEvidence: 1,
    private: "private environment",
  };
  const visual = {
    browserName: "chromium",
    browserVersion: "145.0.1.0",
    viewport: { width: 1440, height: 960, private: "private data" },
    deviceScaleFactor: 1,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    private: "private config",
    screens: ["login", "classroom"].map((name, i) => ({
      name,
      actualSha256: String(i + 1).repeat(64),
      baselineSha256: compare ? String(i + 3).repeat(64) : null,
      maxDiffPixelRatio: compare ? 0.002 : null,
      attachment: "private screenshot",
    })),
  };
  const spec = {
    title: "UI",
    file: "admin.pw.ts",
    line: 1,
    ok: true,
    tests: [
      {
        projectName: "",
        expectedStatus: "passed",
        status: "expected",
        results: [{ status: "passed", duration: 1, stdout: ["private output"] }],
        annotations: [
          { type: "quality-visual", description: JSON.stringify(visual) },
          { type: "other", description: "private annotation" },
        ],
      },
    ],
  };
  return {
    config: { metadata, version: "1.58.2" },
    stats: { expected: 1, skipped: 0, flaky: 0, unexpected: 0, duration: 1 },
    suites: [{ specs: [spec] }],
  };
}
test("visual evidence distinguishes first capture from successful comparison without publishing logs", () => {
  for (const compare of [false, true]) {
    const result = summarizeBrowser(report(compare));
    assert.equal(result.visual.mode, compare ? "compare" : "capture-only");
    assert.equal(result.visual.frontendCommit, "a".repeat(40));
    assert.equal(result.visual.backendCommit, "b".repeat(40));
    assert.equal(result.visual.baselineHistoryCommit, compare ? "c".repeat(40) : null);
    assert.equal(result.visual.browserVersion, "145.0.1.0");
    assert.deepEqual(result.visual.viewport, { width: 1440, height: 960 });
    assert.deepEqual(
      result.visual.screens.map((s) => s.name),
      ["login", "classroom"],
    );
    assert.deepEqual(result.visual.screens[0], {
      name: "login",
      actualSha256: "1".repeat(64),
      baselineSha256: compare ? "3".repeat(64) : null,
      maxDiffPixelRatio: compare ? 0.002 : null,
      status: compare ? "passed" : "captured",
    });
    assert.doesNotMatch(JSON.stringify(result), /private/);
  }
});
test("reject missing or inconsistent visual metadata while preserving old reports", () => {
  const old = report(true);
  delete old.config.metadata.visualEvidence;
  assert.equal(summarizeBrowser(old).visual, undefined);
  for (const change of [
    (r) => (r.config.metadata.frontendCommit = "invalid"),
    (r) => (r.config.metadata.backendCommit = null),
    (r) => (r.config.metadata.baseline = "capture-only"),
    (r) => (r.suites[0].specs[0].tests[0].annotations = []),
    (r) => (r.suites[0].specs[0].tests[0].annotations[0].description = "not JSON"),
    (r) =>
      (r.suites[0].specs[0].tests[0].annotations[0].description =
        r.suites[0].specs[0].tests[0].annotations[0].description.replace("classroom", "login")),
    (r) =>
      (r.suites[0].specs[0].tests[0].annotations[0].description =
        r.suites[0].specs[0].tests[0].annotations[0].description.replace("0.002", "-1")),
    (r) => (r.suites[0].specs[0].tests[0].results[0].status = "failed"),
  ]) {
    const bad = report(true);
    change(bad);
    assert.equal(summarizeBrowser(bad), null);
  }
});
